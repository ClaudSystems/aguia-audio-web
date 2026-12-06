"""Contas com e-mail e senha e sessões por cookie.

- Senhas com Argon2id; nunca guardadas nem registadas em claro.
- Sessão: token aleatório no cookie HttpOnly; na base só o SHA-256.
- Pedidos que mudam estado vindos de outra origem são recusados.
- Limite simples de tentativas de login por IP (um só worker, ver guia).
- Confirmação do e-mail OBRIGATÓRIA: o registo não abre sessão; só depois de abrir o
  link do e-mail (válido 7 dias) a conta pode entrar. Abrir o link já deixa a pessoa
  com sessão iniciada. Contas por confirmar não entram nem com sessões antigas.
- Entrar com Google: o Google garante o e-mail, por isso a conta fica confirmada.
- Recuperação de conta: link de uso único por e-mail, válido 1 hora; a resposta
  é igual exista ou não a conta, e usar o link termina as outras sessões.
"""

import hashlib
import secrets
import time
from collections import defaultdict, deque
from datetime import UTC, datetime, timedelta
from typing import Annotated

from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerifyMismatchError
from fastapi import APIRouter, BackgroundTasks, Cookie, Depends, HTTPException, Request, Response
from pydantic import BaseModel, Field
from sqlalchemy import delete, func, select
from sqlalchemy.orm import Session

from app.config import get_settings
from app.db import get_db
from app.email import enviar_email
from app.google import email_do_google
from app.models import Confirmacao, Conta, Recuperacao, Sessao

COOKIE = "aguia_sessao"
DURACAO_SESSAO = timedelta(days=30)
MAX_TENTATIVAS = 10
JANELA_TENTATIVAS = 15 * 60  # segundos
DURACAO_RECUPERACAO = timedelta(hours=1)
INTERVALO_RECUPERACAO = timedelta(minutes=1)  # não reenviar e-mails em rajada
DURACAO_CONFIRMACAO = timedelta(days=7)

# O site reconhece esta mensagem para mostrar "Reenviar o link".
EMAIL_POR_CONFIRMAR = "Confirme o seu e-mail antes de entrar: abra o link que lhe enviámos."

router = APIRouter(prefix="/api/auth", tags=["auth"])
_ph = PasswordHasher()
# Hash fixo para gastar o mesmo tempo quando o e-mail não existe.
_HASH_FALSO = _ph.hash(secrets.token_urlsafe(16))
_tentativas: dict[str, deque[float]] = defaultdict(deque)


class Registo(BaseModel):
    email: str = Field(min_length=3, max_length=320)
    senha: str = Field(min_length=8, max_length=256)
    aceito_termos: bool


class Entrada(BaseModel):
    email: str = Field(min_length=3, max_length=320)
    senha: str = Field(min_length=1, max_length=256)


class PedidoRecuperacao(BaseModel):
    email: str = Field(min_length=3, max_length=320)


class NovaSenha(BaseModel):
    token: str = Field(min_length=20, max_length=200)
    senha: str = Field(min_length=8, max_length=256)


class TokenEmail(BaseModel):
    token: str = Field(min_length=20, max_length=200)


class PedidoReenvio(BaseModel):
    email: str = Field(min_length=3, max_length=320)


class EntradaGoogle(BaseModel):
    credencial: str = Field(min_length=20, max_length=4096)
    aceito_termos: bool = False


class Registado(BaseModel):
    email: str
    confirmacao_enviada: bool = True


class ContaPublica(BaseModel):
    id: int
    email: str
    email_verificado: bool


def _normalizar_email(email: str) -> str:
    email = email.strip().lower()
    local, _, dominio = email.partition("@")
    if not local or "." not in dominio or " " in email:
        raise HTTPException(422, "E-mail inválido.")
    return email


def _hash_token(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def verificar_origem(request: Request) -> None:
    """Recusa pedidos que mudam estado vindos de outro site (CSRF)."""
    origem = request.headers.get("origin")
    if origem and origem != get_settings().aguia_public_origin:
        raise HTTPException(403, "Origem não permitida.")


def _ip(request: Request) -> str:
    return request.client.host if request.client else "?"


def _limitar(request: Request) -> None:
    agora = time.monotonic()
    fila = _tentativas[_ip(request)]
    while fila and agora - fila[0] > JANELA_TENTATIVAS:
        fila.popleft()
    if len(fila) >= MAX_TENTATIVAS:
        raise HTTPException(429, "Demasiadas tentativas. Tente de novo dentro de alguns minutos.")
    fila.append(agora)


def _abrir_sessao(db: Session, conta: Conta, response: Response) -> None:
    token = secrets.token_urlsafe(32)
    agora = datetime.now(UTC)
    db.execute(delete(Sessao).where(Sessao.expira_em < agora))
    db.add(Sessao(token_hash=_hash_token(token), conta_id=conta.id, expira_em=agora + DURACAO_SESSAO))
    db.commit()
    response.set_cookie(
        COOKIE,
        token,
        max_age=int(DURACAO_SESSAO.total_seconds()),
        httponly=True,
        secure=get_settings().is_production,
        samesite="lax",
        path="/",
    )


def conta_atual(
    db: Annotated[Session, Depends(get_db)],
    aguia_sessao: Annotated[str | None, Cookie()] = None,
) -> Conta:
    if not aguia_sessao:
        raise HTTPException(401, "Sessão em falta.")
    sessao = db.scalar(select(Sessao).where(Sessao.token_hash == _hash_token(aguia_sessao)))
    if sessao is None:
        raise HTTPException(401, "Sessão inválida.")
    expira = sessao.expira_em
    if expira.tzinfo is None:  # SQLite devolve datas sem fuso
        expira = expira.replace(tzinfo=UTC)
    if expira < datetime.now(UTC):
        db.delete(sessao)
        db.commit()
        raise HTTPException(401, "Sessão expirada.")
    conta = db.get(Conta, sessao.conta_id)
    if conta is None:
        raise HTTPException(401, "Sessão inválida.")
    if not conta.email_verificado:
        # Sessões abertas antes de a confirmação ser obrigatória deixam de valer.
        db.delete(sessao)
        db.commit()
        raise HTTPException(403, EMAIL_POR_CONFIRMAR)
    return conta


def _publica(conta: Conta) -> ContaPublica:
    return ContaPublica(id=conta.id, email=conta.email, email_verificado=conta.email_verificado)


@router.post("/registar", status_code=201, dependencies=[Depends(verificar_origem)])
def registar(
    dados: Registo,
    request: Request,
    tarefas: BackgroundTasks,
    db: Annotated[Session, Depends(get_db)],
) -> Registado:
    """Cria a conta por confirmar e envia o link. Não abre sessão."""
    _limitar(request)
    if not dados.aceito_termos:
        raise HTTPException(422, "É preciso aceitar os Termos de Uso e a Política de Privacidade.")
    email = _normalizar_email(dados.email)
    if db.scalar(select(func.count()).select_from(Conta).where(Conta.email == email)):
        raise HTTPException(409, "Já existe uma conta com este e-mail.")
    conta = Conta(
        email=email,
        senha_hash=_ph.hash(dados.senha),
        email_verificado=False,
        termos_aceites_em=datetime.now(UTC),
    )
    db.add(conta)
    db.commit()
    tarefas.add_task(_email_confirmacao, conta.email, criar_link_confirmacao(db, conta))
    return Registado(email=conta.email)


@router.post("/entrar", dependencies=[Depends(verificar_origem)])
def entrar(
    dados: Entrada,
    request: Request,
    response: Response,
    db: Annotated[Session, Depends(get_db)],
) -> ContaPublica:
    _limitar(request)
    erro = HTTPException(401, "E-mail ou senha errados.")
    try:
        email = _normalizar_email(dados.email)
    except HTTPException:
        raise erro from None
    conta = db.scalar(select(Conta).where(Conta.email == email))
    try:
        _ph.verify(conta.senha_hash if conta and conta.senha_hash else _HASH_FALSO, dados.senha)
    except (VerifyMismatchError, InvalidHashError):
        raise erro from None
    if conta is None or conta.senha_hash is None:
        raise erro
    if _ph.check_needs_rehash(conta.senha_hash):
        conta.senha_hash = _ph.hash(dados.senha)
        db.commit()
    if not conta.email_verificado:
        # Senha certa mas e-mail por confirmar: não entra (o link pode ser reenviado).
        raise HTTPException(403, EMAIL_POR_CONFIRMAR)
    _abrir_sessao(db, conta, response)
    return _publica(conta)


@router.get("/config")
def config() -> dict[str, str]:
    """O que o site precisa de saber para mostrar o botão do Google."""
    return {"google_client_id": get_settings().google_client_id}


@router.post("/google", dependencies=[Depends(verificar_origem)])
def entrar_google(
    dados: EntradaGoogle,
    request: Request,
    response: Response,
    db: Annotated[Session, Depends(get_db)],
) -> ContaPublica:
    """Entra (ou cria a conta) com uma conta Google. O e-mail fica confirmado."""
    _limitar(request)
    email_google, _sub = email_do_google(dados.credencial, get_settings().google_client_id)
    email = _normalizar_email(email_google)
    conta = db.scalar(select(Conta).where(Conta.email == email))
    if conta is None:
        if not dados.aceito_termos:
            raise HTTPException(422, "É preciso aceitar os Termos de Uso e a Política de Privacidade.")
        conta = Conta(email=email, senha_hash=None, email_verificado=True, termos_aceites_em=datetime.now(UTC))
        db.add(conta)
    elif not conta.email_verificado:
        # O Google provou que a pessoa controla este e-mail. Uma senha posta antes por
        # outra pessoa (registo com o e-mail alheio) deixa de valer.
        conta.email_verificado = True
        conta.senha_hash = None
        db.execute(delete(Sessao).where(Sessao.conta_id == conta.id))
    db.commit()
    _abrir_sessao(db, conta, response)
    return _publica(conta)


@router.post("/sair", status_code=204, dependencies=[Depends(verificar_origem)])
def sair(
    response: Response,
    db: Annotated[Session, Depends(get_db)],
    aguia_sessao: Annotated[str | None, Cookie()] = None,
) -> Response:
    if aguia_sessao:
        db.execute(delete(Sessao).where(Sessao.token_hash == _hash_token(aguia_sessao)))
        db.commit()
    response.delete_cookie(COOKIE, path="/")
    response.status_code = 204
    return response


@router.get("/eu")
def eu(conta: Annotated[Conta, Depends(conta_atual)]) -> ContaPublica:
    return _publica(conta)


# ─── Recuperação de conta ─────────────────────────────────────────────────────


def _utc(d: datetime) -> datetime:
    return d.replace(tzinfo=UTC) if d.tzinfo is None else d  # SQLite devolve datas sem fuso


def criar_link_recuperacao(db: Session, conta: Conta) -> str:
    """Cria um link de nova senha (anula os anteriores ainda por usar)."""
    agora = datetime.now(UTC)
    db.execute(delete(Recuperacao).where(Recuperacao.conta_id == conta.id, Recuperacao.usada_em.is_(None)))
    token = secrets.token_urlsafe(32)
    db.add(Recuperacao(token_hash=_hash_token(token), conta_id=conta.id, expira_em=agora + DURACAO_RECUPERACAO))
    db.commit()
    return f"{get_settings().aguia_public_origin}/recuperar?token={token}"


def _email_recuperacao(para: str, link: str) -> None:
    texto = (
        "Olá,\n\n"
        "Recebemos um pedido para criar uma nova senha na sua conta do Águia Audio Recorder.\n"
        f"Abra este link para escolher a nova senha (válido durante 1 hora):\n\n{link}\n\n"
        "Se não foi você, ignore este e-mail: a sua senha atual continua a funcionar.\n\n"
        "Águia Audio Recorder\n"
    )
    html = (
        "<p>Olá,</p>"
        "<p>Recebemos um pedido para criar uma nova senha na sua conta do Águia Audio Recorder.</p>"
        f'<p><a href="{link}">Escolher a nova senha</a> (link válido durante 1 hora)</p>'
        "<p>Se não foi você, ignore este e-mail: a sua senha atual continua a funcionar.</p>"
        "<p>Águia Audio Recorder</p>"
    )
    enviar_email(para, "Nova senha do Águia", texto, html)


@router.post("/recuperar", status_code=202, dependencies=[Depends(verificar_origem)])
def recuperar(
    dados: PedidoRecuperacao,
    request: Request,
    tarefas: BackgroundTasks,
    db: Annotated[Session, Depends(get_db)],
) -> dict[str, str]:
    """Envia o link de nova senha. A resposta é sempre a mesma, exista ou não a conta."""
    _limitar(request)
    resposta = {"mensagem": "Se existir uma conta com este e-mail, enviámos um link para criar uma nova senha."}
    try:
        email = _normalizar_email(dados.email)
    except HTTPException:
        return resposta
    conta = db.scalar(select(Conta).where(Conta.email == email))
    if conta is None:
        return resposta
    recente = db.scalar(
        select(Recuperacao).where(
            Recuperacao.conta_id == conta.id,
            Recuperacao.usada_em.is_(None),
            Recuperacao.criada_em > datetime.now(UTC) - INTERVALO_RECUPERACAO,
        )
    )
    if recente is None:
        tarefas.add_task(_email_recuperacao, conta.email, criar_link_recuperacao(db, conta))
    return resposta


@router.post("/nova-senha", dependencies=[Depends(verificar_origem)])
def nova_senha(
    dados: NovaSenha,
    request: Request,
    response: Response,
    db: Annotated[Session, Depends(get_db)],
) -> ContaPublica:
    _limitar(request)
    erro = HTTPException(400, "Este link já não é válido. Peça um novo em \"Esqueci a senha\".")
    pedido = db.scalar(select(Recuperacao).where(Recuperacao.token_hash == _hash_token(dados.token)))
    if pedido is None or pedido.usada_em is not None or _utc(pedido.expira_em) < datetime.now(UTC):
        raise erro
    conta = db.get(Conta, pedido.conta_id)
    if conta is None:
        raise erro
    conta.senha_hash = _ph.hash(dados.senha)
    conta.email_verificado = True  # quem abriu o link controla o e-mail
    pedido.usada_em = datetime.now(UTC)
    # Quem tinha a sessão aberta noutro sítio deixa de a ter.
    db.execute(delete(Sessao).where(Sessao.conta_id == conta.id))
    db.commit()
    _abrir_sessao(db, conta, response)
    return _publica(conta)


# ─── Confirmação do e-mail ────────────────────────────────────────────────────


def criar_link_confirmacao(db: Session, conta: Conta) -> str:
    """Cria um link de confirmação (anula os anteriores ainda por usar)."""
    db.execute(delete(Confirmacao).where(Confirmacao.conta_id == conta.id, Confirmacao.usada_em.is_(None)))
    token = secrets.token_urlsafe(32)
    db.add(
        Confirmacao(
            token_hash=_hash_token(token), conta_id=conta.id, expira_em=datetime.now(UTC) + DURACAO_CONFIRMACAO
        )
    )
    db.commit()
    return f"{get_settings().aguia_public_origin}/confirmar?token={token}"


def _email_confirmacao(para: str, link: str) -> None:
    texto = (
        "Olá,\n\n"
        "Obrigado por criar a sua conta no Águia Audio Recorder.\n"
        f"Confirme o seu e-mail abrindo este link (válido durante 7 dias):\n\n{link}\n\n"
        "A conta só fica ativa depois de confirmar.\n"
        "Se não criou esta conta, ignore este e-mail.\n\n"
        "Águia Audio Recorder\n"
    )
    html = (
        "<p>Olá,</p>"
        "<p>Obrigado por criar a sua conta no Águia Audio Recorder.</p>"
        f'<p><a href="{link}">Confirmar o meu e-mail</a> (link válido durante 7 dias)</p>'
        "<p>A conta só fica ativa depois de confirmar.</p>"
        "<p>Se não criou esta conta, ignore este e-mail.</p>"
        "<p>Águia Audio Recorder</p>"
    )
    enviar_email(para, "Confirme o seu e-mail no Águia", texto, html)


@router.post("/confirmar", dependencies=[Depends(verificar_origem)])
def confirmar(
    dados: TokenEmail,
    request: Request,
    response: Response,
    db: Annotated[Session, Depends(get_db)],
) -> ContaPublica:
    """Confirma o e-mail e abre sessão neste browser (entrada automática)."""
    _limitar(request)
    erro = HTTPException(400, "Este link de confirmação já não é válido. Peça um novo na página de entrada.")
    pedido = db.scalar(select(Confirmacao).where(Confirmacao.token_hash == _hash_token(dados.token)))
    conta = db.get(Conta, pedido.conta_id) if pedido else None
    if pedido is None or conta is None:
        raise erro
    if pedido.usada_em is not None:
        # Link já usado: não volta a abrir sessão (quem o copiar do e-mail mais tarde não entra).
        if conta.email_verificado:
            raise HTTPException(409, "Este e-mail já está confirmado. Entre com o seu e-mail e senha.")
        raise erro
    if _utc(pedido.expira_em) < datetime.now(UTC):
        raise erro
    conta.email_verificado = True
    pedido.usada_em = datetime.now(UTC)
    db.commit()
    _abrir_sessao(db, conta, response)
    return _publica(conta)


@router.post("/reenviar-confirmacao", status_code=202, dependencies=[Depends(verificar_origem)])
def reenviar_confirmacao(
    dados: PedidoReenvio,
    request: Request,
    tarefas: BackgroundTasks,
    db: Annotated[Session, Depends(get_db)],
) -> dict[str, str]:
    """Reenvia o link. A resposta é sempre a mesma, exista ou não a conta por confirmar."""
    _limitar(request)
    resposta = {"mensagem": "Se houver uma conta por confirmar com este e-mail, enviámos um novo link."}
    try:
        email = _normalizar_email(dados.email)
    except HTTPException:
        return resposta
    conta = db.scalar(select(Conta).where(Conta.email == email))
    if conta is None or conta.email_verificado:
        return resposta
    recente = db.scalar(
        select(Confirmacao).where(
            Confirmacao.conta_id == conta.id,
            Confirmacao.usada_em.is_(None),
            Confirmacao.criada_em > datetime.now(UTC) - INTERVALO_RECUPERACAO,
        )
    )
    if recente is None:
        tarefas.add_task(_email_confirmacao, conta.email, criar_link_confirmacao(db, conta))
    return resposta
