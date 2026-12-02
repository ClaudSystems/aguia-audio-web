from urllib.parse import parse_qs, urlparse

from fastapi.testclient import TestClient

from app import auth
from app.main import app
from tests.test_auth import ORIGEM, _email, _registar


def _capturar(monkeypatch):
    enviados: list[tuple[str, str]] = []
    monkeypatch.setattr(auth, "_email_confirmacao", lambda para, link: enviados.append((para, link)))
    return enviados


def _token(link: str) -> str:
    return parse_qs(urlparse(link).query)["token"][0]


def test_registo_envia_confirmacao_e_link_confirma(monkeypatch):
    enviados = _capturar(monkeypatch)
    c = TestClient(app)
    email = _email()
    assert _registar(c, email).json()["email_verificado"] is False
    assert len(enviados) == 1 and enviados[0][0] == email
    assert enviados[0][1].startswith("https://aar.kwanga.cc/confirmar?token=")

    outro = TestClient(app)  # o link funciona mesmo sem sessão (outro browser, telemóvel)
    r = outro.post("/api/auth/confirmar", json={"token": _token(enviados[0][1])}, headers=ORIGEM)
    assert r.status_code == 200 and r.json()["email"] == email
    assert c.get("/api/auth/eu").json()["email_verificado"] is True
    # abrir o link outra vez não é erro
    assert outro.post("/api/auth/confirmar", json={"token": _token(enviados[0][1])}, headers=ORIGEM).status_code == 200


def test_link_invalido():
    c = TestClient(app)
    r = c.post("/api/auth/confirmar", json={"token": "x" * 40}, headers=ORIGEM)
    assert r.status_code == 400


def test_reenviar(monkeypatch):
    enviados = _capturar(monkeypatch)
    c = TestClient(app)
    _registar(c, _email())
    r = c.post("/api/auth/reenviar-confirmacao", headers=ORIGEM)
    assert r.status_code == 202
    assert len(enviados) == 1  # logo a seguir ao registo não reenvia
    assert TestClient(app).post("/api/auth/reenviar-confirmacao", headers=ORIGEM).status_code == 401
