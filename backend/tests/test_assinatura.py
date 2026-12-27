"""Assinatura online: App Manager simulado com uma chave Ed25519 de teste."""

import base64
import hashlib
import hmac
import json
import time
from urllib.parse import parse_qs, urlparse

import pytest
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey
from cryptography.hazmat.primitives.serialization import Encoding, PublicFormat
from fastapi.testclient import TestClient

from app import assinatura
from app.config import get_settings
from app.main import app
from tests.test_auth import ORIGEM, _email
from tests.test_auth import _registar_confirmado as _registar

_PRIV = Ed25519PrivateKey.generate()
_PUB = base64.urlsafe_b64encode(_PRIV.public_key().public_bytes(Encoding.Raw, PublicFormat.Raw)).decode().rstrip("=")
KID = "aguia-recorder-teste"


def _b64(d: dict) -> str:
    return base64.urlsafe_b64encode(json.dumps(d).encode()).decode().rstrip("=")


def _cert(fp: str, nonce: str, lex: int | None, exp: int | None = None, iat: int | None = None) -> str:
    agora = int(time.time())
    iat = iat or agora
    cab = _b64({"alg": "EdDSA", "kid": KID, "typ": "am-machine+v1"})
    corpo = _b64({"iss": "app-manager", "prd": "aguia-recorder", "lic": "l1", "act": "a1", "pol": "online-mensal",
                  "mch": fp, "ent": ["pro"], "max": 1, "trial": False, "iat": iat, "nbf": iat,
                  "lex": lex, "exp": exp or agora + 7 * 86400, "nonce": nonce})
    sig = base64.urlsafe_b64encode(_PRIV.sign(f"{cab}.{corpo}".encode())).decode().rstrip("=")
    return f"{cab}.{corpo}.{sig}"


class AppManagerFalso:
    def __init__(self):
        self.lex = int(time.time()) + 30 * 86400
        self.chaves = {"AGUIA-BOA1-BOA2-BOA3-BOA4"}
        self.chamadas: list[str] = []
        self.dono: dict[str, str] = {}

    def __call__(self, caminho: str, corpo: dict) -> dict:
        self.chamadas.append(caminho)
        if caminho.endswith("/deactivate"):
            return {"ok": True}
        if caminho == "/activations":
            if corpo["key"] not in self.chaves:
                raise assinatura.ErroLicenca("CHAVE_INVALIDA", "Chave inválida.", 404)
            if self.dono.setdefault(corpo["key"], corpo["fingerprint"]) != corpo["fingerprint"]:
                raise assinatura.ErroLicenca("LIMITE_MAQUINAS", "Já está noutra conta.", 409)
        if self.lex < time.time():
            raise assinatura.ErroLicenca("LICENCA_EXPIRADA", "Acabou.", 403)
        return {"activationId": "a1", "certificate": _cert(corpo["fingerprint"], corpo["nonce"], self.lex),
                "renewUrl": "https://appmanager.kwanga.cc/comprar/aguia-recorder?renovar=x"}


@pytest.fixture
def am(monkeypatch):
    monkeypatch.setenv("AM_CHAVES_PUBLICAS", f"{KID}={_PUB}")
    get_settings.cache_clear()
    falso = AppManagerFalso()
    monkeypatch.setattr(assinatura, "_post", falso)
    yield falso
    get_settings.cache_clear()


def test_desligada_sem_chaves_publicas():
    c = TestClient(app)
    _registar(c, _email())
    r = c.get("/api/assinatura").json()
    assert r["ligada"] is False and r["ativa"] is False
    assert [p["id"] for p in r["planos"]] == ["mensal", "anual"]
    # Os preços não estão no código: só no App Manager.
    assert all("mzn" not in p and "usd" not in p for p in r["planos"])


def test_ativar_e_chave_presa_a_conta(am):
    c = TestClient(app)
    _registar(c, _email())
    assert c.get("/api/assinatura").json()["ativa"] is False
    r = c.post("/api/assinatura/ativar", json={"chave": "AGUIA-MA11-MA22-MA33-MA44"}, headers=ORIGEM)
    assert r.status_code == 404 and r.json()["detail"]["code"] == "CHAVE_INVALIDA"
    r = c.post("/api/assinatura/ativar", json={"chave": "aguia-boa1-boa2-boa3-boa4"}, headers=ORIGEM)
    assert r.status_code == 200, r.text
    e = r.json()
    assert e["ativa"] is True and e["plano"] == "online-mensal" and e["chave_fim"] == "BOA4"
    assert e["renovar_url"].startswith("https://appmanager.kwanga.cc/")

    # outra conta não pode usar a mesma chave
    outro = TestClient(app)
    _registar(outro, _email())
    r = outro.post("/api/assinatura/ativar", json={"chave": "AGUIA-BOA1-BOA2-BOA3-BOA4"}, headers=ORIGEM)
    assert r.status_code == 409


def test_certificado_falsificado_nao_da_pro(am):
    c = TestClient(app)
    _registar(c, _email())
    c.post("/api/assinatura/ativar", json={"chave": "AGUIA-BOA1-BOA2-BOA3-BOA4"}, headers=ORIGEM)
    from sqlalchemy import select

    from app.db import _session_factory
    from app.models import Assinatura

    with _session_factory()() as db:
        a = db.scalars(select(Assinatura)).all()[-1]
        cab, corpo, sig = a.certificado.split(".")
        dados = json.loads(base64.urlsafe_b64decode(corpo + "=="))
        dados["lex"] = None  # tentar passar a vitalícia
        a.certificado = f"{cab}.{_b64(dados)}.{sig}"
        db.commit()
    am.chaves.clear()  # nem renovar nem ativar de novo funciona
    assert c.get("/api/assinatura").json()["ativa"] is False


def test_expira_e_volta_depois_de_pagar(am):
    c = TestClient(app)
    _registar(c, _email())
    c.post("/api/assinatura/ativar", json={"chave": "AGUIA-BOA1-BOA2-BOA3-BOA4"}, headers=ORIGEM)
    am.lex = int(time.time()) - 3600  # o mês pago acabou
    from sqlalchemy import select

    from app.db import _session_factory
    from app.models import Assinatura

    with _session_factory()() as db:
        a = db.scalars(select(Assinatura)).all()[-1]
        fp = assinatura.impressao(a.conta_id)
        a.certificado = _cert(fp, "x", am.lex)
        db.commit()
    e = c.get("/api/assinatura").json()
    assert e["ativa"] is False and e["erro"] == "LICENCA_EXPIRADA" and e["renovar_url"]

    am.lex = int(time.time()) + 30 * 86400  # pagou a renovação
    with _session_factory()() as db:  # passou o tempo de espera entre tentativas
        a = db.scalars(select(Assinatura)).all()[-1]
        a.atualizada_em = a.atualizada_em.replace(year=2000)
        db.commit()
    assert c.get("/api/assinatura").json()["ativa"] is True


def test_desativar(am):
    c = TestClient(app)
    _registar(c, _email())
    c.post("/api/assinatura/ativar", json={"chave": "AGUIA-BOA1-BOA2-BOA3-BOA4"}, headers=ORIGEM)
    r = c.post("/api/assinatura/desativar", headers=ORIGEM).json()
    assert r["ativa"] is False and "chave_fim" not in r
    assert am.chamadas[-1].endswith("/deactivate")


SEGREDO_CONTA = "segredo-de-teste-conta-aguia-1234567890"
LOJA = "https://appmanager.kwanga.cc/comprar/aguia-recorder"


def _assinado(raw: str, ts: str | None = None) -> dict[str, str]:
    ts = ts or str(int(time.time() * 1000))
    sig = hmac.new(SEGREDO_CONTA.encode(), f"{ts}.".encode() + raw.encode(), hashlib.sha256).hexdigest()
    return {"content-type": "application/json", "x-am-timestamp": ts, "x-am-signature": sig}


@pytest.fixture
def conta_ligada(monkeypatch):
    monkeypatch.setenv("AM_CHAVES_PUBLICAS", f"{KID}={_PUB}")
    monkeypatch.setenv("AM_ACCOUNT_SHARED_SECRET", SEGREDO_CONTA)
    get_settings.cache_clear()
    assinatura._sem_licenca.clear()
    yield
    get_settings.cache_clear()
    assinatura._sem_licenca.clear()


def _codigo(c: TestClient) -> str:
    r = c.post("/api/assinatura/checkout/codigo", json={"voltar": LOJA + "?estado=abc"}, headers=ORIGEM)
    assert r.status_code == 200, r.text
    q = parse_qs(urlparse(r.json()["url"]).query)
    assert q["estado"] == ["abc"]
    return q["conta"][0]


def test_checkout_codigo_e_troca(conta_ligada):
    anonimo = TestClient(app)
    r = anonimo.post("/api/assinatura/checkout/codigo", json={"voltar": LOJA}, headers=ORIGEM)
    assert r.status_code == 401
    c = TestClient(app)
    email = _email()
    _registar(c, email)
    for mau in ("https://mau.exemplo/comprar/x", "https://appmanager.kwanga.cc/outra"):
        assert c.post("/api/assinatura/checkout/codigo", json={"voltar": mau}, headers=ORIGEM).status_code == 400
    raw = json.dumps({"codigo": _codigo(c)})
    servidor = TestClient(app)
    assert servidor.post("/api/assinatura/checkout/trocar", content=raw, headers=_assinado(raw, ts="123")).status_code == 401
    r = servidor.post("/api/assinatura/checkout/trocar", content=raw, headers=_assinado(raw))
    assert r.status_code == 200, r.text
    d = r.json()
    assert d["subject"] == f"aguia:{d['accountId']}" and d["email"] == email.lower() and d["emailVerified"] is True
    # Uso único
    assert servidor.post("/api/assinatura/checkout/trocar", content=raw, headers=_assinado(raw)).status_code == 400


def test_licenca_paga_activa_sozinha(conta_ligada, monkeypatch):
    chamadas: list[dict] = []
    paga = {"ja": False}

    def post_conta(caminho: str, corpo: dict) -> dict:
        assert caminho == "/account-activations"
        chamadas.append(corpo)
        if not paga["ja"]:
            raise assinatura.ErroLicenca("SEM_LICENCA", "Não há licença ativa nesta conta.", 404)
        return {"activationId": "a-conta", "renewUrl": None,
                "certificate": _cert(corpo["fingerprint"], corpo["nonce"], int(time.time()) + 30 * 86400)}

    monkeypatch.setattr(assinatura, "_post_conta", post_conta)
    c = TestClient(app)
    _registar(c, _email())
    assert c.get("/api/assinatura").json()["ativa"] is False
    assert c.get("/api/assinatura").json()["ativa"] is False
    assert len(chamadas) == 1  # não repete o pedido logo a seguir
    paga["ja"] = True
    _codigo(c)  # passou pela loja: volta a perguntar de imediato
    e = c.get("/api/assinatura").json()
    assert e["ativa"] is True and e["chave_fim"] is None
    assert chamadas[-1]["subject"].startswith("aguia:")
