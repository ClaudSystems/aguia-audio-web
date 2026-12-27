"""Assinatura da versão online (recorder.kwanga.cc): mensal ou anual, paga no App Manager.

Fluxo:
1. O cliente escolhe o plano e paga na loja do App Manager (e-Mola, M-Pesa ou PayPal)
   e recebe uma chave AGUIA-….
2. Cola a chave no site. Este servidor ativa-a no App Manager com a "máquina" = a conta
   (a mesma chave não serve para outra conta) e guarda o certificado assinado.
3. O certificado dura poucos dias; o servidor renova-o sozinho. Quando o período pago acaba,
   o cliente paga a renovação (link renovar_url) e a mesma chave volta a valer.

O certificado é verificado aqui (Ed25519, chaves públicas embutidas na configuração),
nunca no browser.
"""

from __future__ import annotations

import base64
import hashlib
import hmac
import json
import logging
import secrets
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import UTC, datetime, timedelta
from typing import Annotated

from cryptography.exceptions import InvalidSignature
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PublicKey
from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel, Field
from sqlalchemy import delete, select, update
from sqlalchemy.orm import Session

from app.auth import conta_atual, verificar_origem
from app.config import get_settings
from app.db import get_db
from app.models import Assinatura, CheckoutCodigo, Conta

log = logging.getLogger(__name__)

TIPO_CERT = "am-machine+v1"
TOLERANCIA = 300  # 5 min para relógios desacertados
# Depois de uma falha de rede ou de uma licença expirada, não voltar a perguntar antes disto.
ESPERA_NOVA_TENTATIVA = timedelta(minutes=10)
JANELA_CONTA_MS = 5 * 60_000
DURACAO_CODIGO = timedelta(minutes=5)
# Conta sem licença: não voltar a perguntar ao App Manager em cada pedido. Curto, para a
# licença aparecer logo depois de pagar.
ESPERA_SEM_LICENCA_S = 20
_sem_licenca: dict[int, float] = {}

# Planos da versão online. Os preços não ficam no código: vivem só nos planos do App Manager
# e o cliente vê-os na loja (AM_LOJA_URL).
PLANOS = [
    {"id": "mensal", "nome": "Mensal", "periodo": "mês"},
    {"id": "anual", "nome": "Anual", "periodo": "ano"},
]

router = APIRouter(prefix="/api/assinatura", tags=["assinatura"])


class ErroLicenca(Exception):
    def __init__(self, codigo: str, mensagem: str, estado: int | None = None):
        super().__init__(f"{codigo}: {mensagem}")
        self.codigo, self.mensagem, self.estado = codigo, mensagem, estado


def _b64(s: str) -> bytes:
    return base64.urlsafe_b64decode(s + "=" * (-len(s) % 4))


def impressao(conta_id: int) -> str:
    """Fingerprint da "máquina" = a conta (mesma fórmula do SDK do App Manager)."""
    h = hashlib.sha256(get_settings().am_produto.encode() + b"\0")
    for parte in ("conta", str(conta_id)):
        h.update(parte.encode() + b"\0")
    return "sha256:" + h.hexdigest()


def subject(conta_id: int) -> str:
    """Identificador da conta no App Manager (campo License.subject)."""
    return f"aguia:{conta_id}"


def verificar_certificado(cert: str, fingerprint: str, agora: int | None = None) -> dict:
    """Verifica sem rede. Devolve o conteúdo ou lança ValueError(motivo)."""
    cfg = get_settings()
    partes = cert.strip().split(".")
    if len(partes) != 3:
        raise ValueError("FORMATO_INVALIDO")
    try:
        cab = json.loads(_b64(partes[0]))
        conteudo = json.loads(_b64(partes[1]))
        assinatura = _b64(partes[2])
    except Exception as e:
        raise ValueError("FORMATO_INVALIDO") from e
    if cab.get("alg") != "EdDSA" or cab.get("typ") != TIPO_CERT:
        raise ValueError("FORMATO_INVALIDO")
    chave = cfg.chaves_publicas.get(cab.get("kid", ""))
    if not chave:
        raise ValueError("CHAVE_DESCONHECIDA")
    try:
        Ed25519PublicKey.from_public_bytes(_b64(chave)).verify(assinatura, f"{partes[0]}.{partes[1]}".encode())
    except (InvalidSignature, ValueError) as e:
        raise ValueError("ASSINATURA_INVALIDA") from e
    agora = int(time.time()) if agora is None else agora
    if conteudo.get("prd") != cfg.am_produto:
        raise ValueError("PRODUTO_ERRADO")
    if conteudo.get("mch") != fingerprint:
        raise ValueError("MAQUINA_ERRADA")
    if agora + TOLERANCIA < conteudo["nbf"]:
        raise ValueError("AINDA_NAO_VALIDO")
    if conteudo.get("lex") is not None and agora - TOLERANCIA >= conteudo["lex"]:
        raise ValueError("LICENCA_EXPIRADA")
    if agora - TOLERANCIA >= conteudo["exp"]:
        raise ValueError("CERTIFICADO_EXPIRADO")
    return conteudo


def _post(caminho: str, corpo: dict) -> dict:
    """Chamada à API pública do App Manager (sem segredos: a prova é a chave ou o certificado)."""
    cfg = get_settings()
    url = f"{cfg.am_api}/products/{cfg.am_produto}{caminho}"
    pedido = urllib.request.Request(
        url, data=json.dumps(corpo).encode(), method="POST",
        headers={"Content-Type": "application/json", "User-Agent": "recorder.kwanga.cc"},
    )
    try:
        with urllib.request.urlopen(pedido, timeout=15) as r:
            return json.loads(r.read())
    except urllib.error.HTTPError as e:
        try:
            dados = json.loads(e.read())
        except (ValueError, OSError):
            dados = {}
        raise ErroLicenca(dados.get("code", "ERRO"), dados.get("message", "Erro no servidor de licenças."), e.code) from e
    except (urllib.error.URLError, TimeoutError, OSError) as e:
        raise ErroLicenca("SEM_LIGACAO", "Não foi possível falar com o servidor de licenças. Tente daqui a pouco.") from e


def _emitir(caminho: str, corpo: dict, fingerprint: str) -> dict:
    """Pede um certificado e confirma que é autêntico e responde a este pedido (nonce)."""
    nonce = secrets.token_urlsafe(24)
    res = _post(caminho, {**{k: v for k, v in corpo.items() if v}, "fingerprint": fingerprint, "nonce": nonce})
    try:
        conteudo = verificar_certificado(res["certificate"], fingerprint)
    except (KeyError, ValueError) as e:
        raise ErroLicenca("CERTIFICADO_INVALIDO", "O servidor de licenças devolveu um certificado inválido.") from e
    if conteudo.get("nonce") != nonce:
        raise ErroLicenca("CERTIFICADO_INVALIDO", "O servidor de licenças devolveu um certificado inválido.")
    return res


def _assinar_conta(raw: bytes, ts: str) -> str:
    segredo = get_settings().am_account_shared_secret
    return hmac.new(segredo.encode(), f"{ts}.".encode() + raw, hashlib.sha256).hexdigest()


def _post_conta(caminho: str, corpo: dict) -> dict:
    """Pedido ao App Manager assinado com o segredo partilhado."""
    cfg = get_settings()
    raw = json.dumps(corpo).encode()
    ts = str(int(time.time() * 1000))
    pedido = urllib.request.Request(
        f"{cfg.am_api}/products/{cfg.am_produto}{caminho}", data=raw, method="POST",
        headers={
            "Content-Type": "application/json",
            "User-Agent": "recorder.kwanga.cc",
            "x-am-timestamp": ts,
            "x-am-signature": _assinar_conta(raw, ts),
        },
    )
    try:
        with urllib.request.urlopen(pedido, timeout=15) as r:
            return json.loads(r.read())
    except urllib.error.HTTPError as e:
        try:
            dados = json.loads(e.read())
        except (ValueError, OSError):
            dados = {}
        raise ErroLicenca(dados.get("code", "ERRO"), dados.get("message", "Erro no servidor de licenças."), e.code) from e
    except (urllib.error.URLError, TimeoutError, OSError) as e:
        raise ErroLicenca("SEM_LIGACAO", "Não foi possível falar com o servidor de licenças. Tente daqui a pouco.") from e


def _emitir_conta(conta: Conta) -> dict:
    """Certificado da licença ligada à conta, sem chave."""
    from app import __version__

    fp = impressao(conta.id)
    nonce = secrets.token_urlsafe(24)
    res = _post_conta("/account-activations", {
        "subject": subject(conta.id),
        "fingerprint": fp,
        "machineName": f"conta {conta.id} (web)",
        "appVersion": __version__,
        "nonce": nonce,
    })
    try:
        conteudo = verificar_certificado(res["certificate"], fp)
    except (KeyError, ValueError) as e:
        raise ErroLicenca("CERTIFICADO_INVALIDO", "O servidor de licenças devolveu um certificado inválido.") from e
    if conteudo.get("nonce") != nonce:
        raise ErroLicenca("CERTIFICADO_INVALIDO", "O servidor de licenças devolveu um certificado inválido.")
    return res


def _reativar(a: Assinatura, conta: Conta) -> dict:
    if get_settings().am_account_shared_secret:
        try:
            return _emitir_conta(conta)
        except ErroLicenca as e:
            if not a.chave:
                raise
            log.info("activar pela conta falhou (%s); a usar a chave", e.codigo)
    if a.chave:
        return _ativar(a.chave, conta)
    raise ErroLicenca("SEM_LICENCA", "Não há licença activa nesta conta.", 404)


def _ativar_auto(conta: Conta, db: Session) -> Assinatura | None:
    """Conta sem assinatura guardada: pergunta se já há uma licença paga nela."""
    if not get_settings().am_account_shared_secret:
        return None
    if time.monotonic() - _sem_licenca.get(conta.id, -ESPERA_SEM_LICENCA_S) < ESPERA_SEM_LICENCA_S:
        return None
    try:
        res = _emitir_conta(conta)
    except ErroLicenca as e:
        _sem_licenca[conta.id] = time.monotonic()
        log.info("assinatura automática da conta %s: %s", conta.id, e.codigo)
        return None
    _sem_licenca.pop(conta.id, None)
    a = Assinatura(conta_id=conta.id, chave=None, ativacao_id="", certificado="")
    _guardar(a, res)
    db.add(a)
    db.commit()
    return a


def _ativar(chave: str, conta: Conta) -> dict:
    from app import __version__

    return _emitir("/activations", {"key": chave, "machineName": f"conta {conta.id} (web)", "appVersion": __version__},
                   impressao(conta.id))


def _renovar(a: Assinatura) -> dict:
    from app import __version__

    return _emitir(f"/activations/{a.ativacao_id}/refresh", {"certificate": a.certificado, "appVersion": __version__},
                   impressao(a.conta_id))


def _guardar(a: Assinatura, res: dict) -> None:
    a.ativacao_id = res["activationId"]
    a.certificado = res["certificate"]
    if res.get("renewUrl"):
        a.renovar_url = res["renewUrl"]
    a.ultimo_erro = None
    a.atualizada_em = datetime.now(UTC)


def _recente(a: Assinatura) -> bool:
    quando = a.atualizada_em if a.atualizada_em.tzinfo else a.atualizada_em.replace(tzinfo=UTC)
    return datetime.now(UTC) - quando < ESPERA_NOVA_TENTATIVA


def _atualizar(a: Assinatura, conta: Conta, db: Session) -> dict | None:
    """Conteúdo do certificado válido, renovando-o quando preciso. None = sem acesso Pro."""
    fp = impressao(a.conta_id)
    try:
        conteudo = verificar_certificado(a.certificado, fp)
        if time.time() < conteudo["iat"] + (conteudo["exp"] - conteudo["iat"]) / 2 or _recente(a):
            return conteudo
        motivo = None
    except ValueError as e:
        motivo = str(e)
        conteudo = None
        if motivo in ("FORMATO_INVALIDO", "CHAVE_DESCONHECIDA", "ASSINATURA_INVALIDA", "PRODUTO_ERRADO", "MAQUINA_ERRADA") \
                and _recente(a):
            return None
        if motivo in ("LICENCA_EXPIRADA", "CERTIFICADO_EXPIRADO") and a.ultimo_erro and _recente(a):
            return None
    # Renovar o certificado; se a licença acabou, tentar ativar de novo (o cliente pode já ter pago a renovação).
    try:
        try:
            res = _renovar(a)
        except ErroLicenca as e:
            if e.codigo not in ("LICENCA_EXPIRADA", "ATIVACAO_INVALIDA", "CERTIFICADO_INVALIDO"):
                raise
            res = _reativar(a, conta)
        _guardar(a, res)
        db.commit()
        return verificar_certificado(a.certificado, fp)
    except ErroLicenca as e:
        log.info("assinatura da conta %s: %s", a.conta_id, e.codigo)
        a.ultimo_erro = e.codigo
        a.atualizada_em = datetime.now(UTC)
        db.commit()
        # Sem rede: o certificado atual continua a valer até ao fim (não bloquear por falha nossa).
        return conteudo if e.codigo == "SEM_LIGACAO" else None
    except ValueError:
        return None


def assinatura_ativa(conta: Conta, db: Session) -> dict | None:
    """Conteúdo do certificado se a conta tem assinatura paga em vigor."""
    if not get_settings().chaves_publicas:
        return None
    a = db.scalar(select(Assinatura).where(Assinatura.conta_id == conta.id))
    if a is None:
        a = _ativar_auto(conta, db)
        if a is None:
            return None
    return _atualizar(a, conta, db)


MENSAGENS = {
    "LICENCA_EXPIRADA": "O período pago acabou. Renove para continuar com o Pro.",
    "LICENCA_SUSPENSA": "A assinatura está suspensa. Contacte o suporte.",
    "LICENCA_REVOGADA": "A assinatura foi cancelada.",
    "SEM_LIGACAO": "Não foi possível confirmar a assinatura agora. Tente daqui a pouco.",
}


def _estado(conta: Conta, db: Session) -> dict:
    cfg = get_settings()
    base = {"ligada": bool(cfg.chaves_publicas), "loja_url": cfg.am_loja_url, "planos": PLANOS}
    if not cfg.chaves_publicas:
        return {**base, "ativa": False}
    a = db.scalar(select(Assinatura).where(Assinatura.conta_id == conta.id))
    if a is None:
        a = _ativar_auto(conta, db)
        if a is None:
            return {**base, "ativa": False}
    c = _atualizar(a, conta, db)
    return {
        **base,
        "ativa": c is not None,
        "plano": (c or {}).get("pol"),
        "expira_em": (c or {}).get("lex"),
        "chave_fim": a.chave[-4:] if a.chave else None,
        "renovar_url": a.renovar_url,
        "erro": None if c else (a.ultimo_erro or "LICENCA_EXPIRADA"),
        "mensagem": None if c else MENSAGENS.get(a.ultimo_erro or "LICENCA_EXPIRADA", "A assinatura não está ativa."),
    }


@router.get("")
def estado(conta: Annotated[Conta, Depends(conta_atual)], db: Annotated[Session, Depends(get_db)]) -> dict:
    return _estado(conta, db)


class PedidoCodigoCheckout(BaseModel):
    voltar: str = Field(min_length=10, max_length=1024)


def _voltar_valido(voltar: str) -> bool:
    """Só devolve o código à página de compra da loja configurada."""
    try:
        alvo = urllib.parse.urlsplit(voltar)
        loja = urllib.parse.urlsplit(get_settings().am_loja_url)
    except ValueError:
        return False
    return (
        alvo.scheme == loja.scheme
        and alvo.netloc == loja.netloc
        and alvo.path.startswith("/comprar/")
        and ".." not in alvo.path
    )


@router.post("/checkout/codigo", dependencies=[Depends(verificar_origem)])
def checkout_codigo(pedido: PedidoCodigoCheckout, conta: Annotated[Conta, Depends(conta_atual)],
                    db: Annotated[Session, Depends(get_db)]) -> dict:
    if not get_settings().am_account_shared_secret:
        raise HTTPException(503, "A compra com a conta ainda não está configurada.")
    if not _voltar_valido(pedido.voltar):
        raise HTTPException(400, "Endereço de retorno inválido.")
    agora = datetime.now(UTC)
    token = secrets.token_urlsafe(24)
    db.execute(delete(CheckoutCodigo).where(CheckoutCodigo.expira_em < agora - timedelta(hours=1)))
    db.add(CheckoutCodigo(conta_id=conta.id, codigo_hash=hashlib.sha256(token.encode()).hexdigest(),
                          expira_em=agora + DURACAO_CODIGO))
    # Vai comprar: uma falha anterior (licença expirada) não deve adiar a nova tentativa.
    db.execute(update(Assinatura).where(Assinatura.conta_id == conta.id).values(ultimo_erro=None))
    db.commit()
    # Voltou à loja: depois de pagar, perguntar outra vez sem esperar.
    _sem_licenca.pop(conta.id, None)
    partes = urllib.parse.urlsplit(pedido.voltar)
    query = [(k, v) for k, v in urllib.parse.parse_qsl(partes.query, keep_blank_values=True) if k != "conta"]
    query.append(("conta", token))
    return {"url": urllib.parse.urlunsplit(partes._replace(query=urllib.parse.urlencode(query)))}


def _verificar_hmac_conta(request: Request, raw: bytes) -> None:
    segredo = get_settings().am_account_shared_secret
    if not segredo:
        raise HTTPException(503, "A compra com a conta ainda não está configurada.")
    ts = request.headers.get("x-am-timestamp") or ""
    sig = request.headers.get("x-am-signature") or ""
    if not ts.isdigit() or not sig:
        raise HTTPException(401, "Assinatura em falta.")
    if abs(int(time.time() * 1000) - int(ts)) > JANELA_CONTA_MS:
        raise HTTPException(401, "Relógio fora da janela.")
    if not hmac.compare_digest(_assinar_conta(raw, ts), sig):
        raise HTTPException(401, "Assinatura inválida.")


@router.post("/checkout/trocar")
async def checkout_trocar(request: Request, db: Annotated[Session, Depends(get_db)]) -> dict:
    """O App Manager troca o código pela conta (pedido entre servidores, assinado)."""
    raw = await request.body()
    _verificar_hmac_conta(request, raw)
    try:
        codigo = str(json.loads(raw).get("codigo", "")).strip()
    except (ValueError, AttributeError) as e:
        raise HTTPException(400, "Pedido inválido.") from e
    agora = datetime.now(UTC)
    linha = db.scalar(select(CheckoutCodigo).where(
        CheckoutCodigo.codigo_hash == hashlib.sha256(codigo.encode()).hexdigest()))
    if linha is None:
        raise HTTPException(404, "Código inválido.")
    expira = linha.expira_em if linha.expira_em.tzinfo else linha.expira_em.replace(tzinfo=UTC)
    if linha.usado_em is not None or expira < agora:
        raise HTTPException(400, "Código expirado ou já usado.")
    conta = db.get(Conta, linha.conta_id)
    if conta is None or not conta.email_verificado:
        raise HTTPException(403, "Conta não confirmada.")
    r = db.execute(update(CheckoutCodigo)
                   .where(CheckoutCodigo.id == linha.id, CheckoutCodigo.usado_em.is_(None))
                   .values(usado_em=agora))
    if r.rowcount != 1:
        raise HTTPException(400, "Código já usado.")
    db.commit()
    return {"accountId": str(conta.id), "subject": subject(conta.id), "email": conta.email, "emailVerified": True}


class PedidoAtivar(BaseModel):
    chave: str = Field(min_length=10, max_length=64)


@router.post("/ativar", dependencies=[Depends(verificar_origem)])
def ativar(pedido: PedidoAtivar, conta: Annotated[Conta, Depends(conta_atual)],
           db: Annotated[Session, Depends(get_db)]) -> dict:
    if not get_settings().chaves_publicas:
        raise HTTPException(503, "As assinaturas ainda não estão disponíveis.")
    chave = pedido.chave.strip().upper()
    try:
        res = _ativar(chave, conta)
    except ErroLicenca as e:
        raise HTTPException(e.estado if e.estado in (400, 403, 404, 409, 429) else 502,
                            {"code": e.codigo, "message": e.mensagem}) from e
    a = db.scalar(select(Assinatura).where(Assinatura.conta_id == conta.id))
    if a is None:
        a = Assinatura(conta_id=conta.id, chave=chave, ativacao_id="", certificado="")
        db.add(a)
    a.chave = chave
    a.renovar_url = None
    _guardar(a, res)
    db.commit()
    return _estado(conta, db)


@router.post("/desativar", dependencies=[Depends(verificar_origem)])
def desativar(conta: Annotated[Conta, Depends(conta_atual)], db: Annotated[Session, Depends(get_db)]) -> dict:
    """Tira a chave desta conta (liberta o lugar no App Manager, para a usar noutra conta)."""
    a = db.scalar(select(Assinatura).where(Assinatura.conta_id == conta.id))
    if a is not None:
        try:
            _post(f"/activations/{a.ativacao_id}/deactivate",
                  {"certificate": a.certificado, "fingerprint": impressao(conta.id)})
        except ErroLicenca as e:
            log.info("desativar assinatura da conta %s: %s", conta.id, e.codigo)
        db.delete(a)
        db.commit()
    return _estado(conta, db)
