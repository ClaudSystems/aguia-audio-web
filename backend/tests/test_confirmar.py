from urllib.parse import parse_qs, urlparse

from fastapi.testclient import TestClient

from app import auth
from app.main import app
from tests.test_auth import ORIGEM, _email, _registar, _registar_confirmado


def _capturar(monkeypatch):
    enviados: list[tuple[str, str]] = []
    monkeypatch.setattr(auth, "_email_confirmacao", lambda para, link: enviados.append((para, link)))
    return enviados


def _token(link: str) -> str:
    return parse_qs(urlparse(link).query)["token"][0]


def test_registo_envia_confirmacao_e_link_confirma_e_entra(monkeypatch):
    enviados = _capturar(monkeypatch)
    c = TestClient(app)
    email = _email()
    assert _registar(c, email).status_code == 201
    assert len(enviados) == 1 and enviados[0][0] == email
    assert enviados[0][1].startswith("https://recorder.kwanga.cc/confirmar?token=")

    outro = TestClient(app)  # o link funciona noutro browser (telemóvel) e entra lá
    r = outro.post("/api/auth/confirmar", json={"token": _token(enviados[0][1])}, headers=ORIGEM)
    assert r.status_code == 200 and r.json()["email"] == email and r.json()["email_verificado"] is True
    assert outro.get("/api/auth/eu").status_code == 200
    # agora entra com e-mail e senha
    assert c.post("/api/auth/entrar", json={"email": email, "senha": "senha-forte-1"}, headers=ORIGEM).status_code == 200
    # o mesmo link não volta a abrir sessão
    terceiro = TestClient(app)
    r = terceiro.post("/api/auth/confirmar", json={"token": _token(enviados[0][1])}, headers=ORIGEM)
    assert r.status_code == 409
    assert terceiro.get("/api/auth/eu").status_code == 401


def test_link_invalido():
    c = TestClient(app)
    r = c.post("/api/auth/confirmar", json={"token": "x" * 40}, headers=ORIGEM)
    assert r.status_code == 400


def test_reenviar_por_email_sem_sessao(monkeypatch):
    enviados = _capturar(monkeypatch)
    email = _email()
    _registar(TestClient(app), email)
    c = TestClient(app)
    r = c.post("/api/auth/reenviar-confirmacao", json={"email": email}, headers=ORIGEM)
    assert r.status_code == 202
    assert len(enviados) == 1  # logo a seguir ao registo não reenvia
    # a resposta é igual para um e-mail sem conta
    r2 = c.post("/api/auth/reenviar-confirmacao", json={"email": _email()}, headers=ORIGEM)
    assert r2.status_code == 202 and r2.json() == r.json()


def test_sessao_antiga_de_conta_por_confirmar_deixa_de_valer():
    from app.db import _session_factory
    from app.models import Conta

    c = TestClient(app)
    email = _email()
    _registar_confirmado(c, email)
    with _session_factory()() as db:  # simula uma conta antiga, nunca confirmada, com sessão
        conta = db.query(Conta).filter_by(email=email).one()
        conta.email_verificado = False
        db.commit()
    r = c.get("/api/auth/eu")
    assert r.status_code == 403
    assert c.get("/api/auth/eu").status_code == 401  # a sessão foi apagada
