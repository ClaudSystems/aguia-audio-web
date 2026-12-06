import uuid
from urllib.parse import parse_qs, urlparse

from fastapi.testclient import TestClient

from app import auth
from app.main import app

ORIGEM = {"Origin": "https://recorder.kwanga.cc"}


def _email() -> str:
    return f"t{uuid.uuid4().hex[:8]}@exemplo.com"


def _registar(c: TestClient, email: str, senha: str = "senha-forte-1"):
    return c.post(
        "/api/auth/registar",
        json={"email": email, "senha": senha, "aceito_termos": True},
        headers=ORIGEM,
    )


def _registar_confirmado(c: TestClient, email: str, senha: str = "senha-forte-1"):
    """Regista e abre o link de confirmação no mesmo browser (fica com sessão)."""
    links: list[str] = []
    original = auth._email_confirmacao
    auth._email_confirmacao = lambda _para, link: links.append(link)
    try:
        r = _registar(c, email, senha)
    finally:
        auth._email_confirmacao = original
    assert r.status_code == 201, r.text
    token = parse_qs(urlparse(links[0]).query)["token"][0]
    assert c.post("/api/auth/confirmar", json={"token": token}, headers=ORIGEM).status_code == 200
    return r


def test_registo_nao_abre_sessao_nem_deixa_entrar_sem_confirmar():
    c = TestClient(app)
    email = _email()
    r = _registar(c, email)
    assert r.status_code == 201
    assert r.json() == {"email": email, "confirmacao_enviada": True}
    assert "set-cookie" not in r.headers
    assert c.get("/api/auth/eu").status_code == 401
    r = c.post("/api/auth/entrar", json={"email": email, "senha": "senha-forte-1"}, headers=ORIGEM)
    assert r.status_code == 403 and r.json()["detail"] == auth.EMAIL_POR_CONFIRMAR
    # senha errada numa conta por confirmar: o erro de sempre (não revela que a conta existe)
    r = c.post("/api/auth/entrar", json={"email": email, "senha": "errada-123"}, headers=ORIGEM)
    assert r.status_code == 401


def test_registar_entrar_eu_sair():
    c = TestClient(app)
    email = _email()
    _registar_confirmado(c, email.upper())
    assert c.get("/api/auth/eu").json()["email"] == email

    assert c.post("/api/auth/sair", headers=ORIGEM).status_code == 204
    assert c.get("/api/auth/eu").status_code == 401

    r = c.post("/api/auth/entrar", json={"email": email, "senha": "senha-forte-1"}, headers=ORIGEM)
    assert r.status_code == 200
    assert c.get("/api/auth/eu").status_code == 200


def test_cookie_httponly():
    c = TestClient(app)
    email = _email()
    _registar_confirmado(c, email)
    r = c.post("/api/auth/entrar", json={"email": email, "senha": "senha-forte-1"}, headers=ORIGEM)
    cookie = r.headers["set-cookie"].lower()
    assert "httponly" in cookie and "samesite=lax" in cookie


def test_email_repetido():
    c = TestClient(app)
    email = _email()
    assert _registar(c, email).status_code == 201
    assert _registar(TestClient(app), email).status_code == 409


def test_senha_errada_e_email_inexistente_dao_o_mesmo_erro():
    c = TestClient(app)
    email = _email()
    _registar(c, email)
    a = TestClient(app).post("/api/auth/entrar", json={"email": email, "senha": "x"}, headers=ORIGEM)
    b = TestClient(app).post(
        "/api/auth/entrar", json={"email": _email(), "senha": "x"}, headers=ORIGEM
    )
    assert a.status_code == b.status_code == 401
    assert a.json() == b.json()


def test_termos_obrigatorios_e_senha_curta():
    c = TestClient(app)
    r = c.post(
        "/api/auth/registar",
        json={"email": _email(), "senha": "senha-forte-1", "aceito_termos": False},
        headers=ORIGEM,
    )
    assert r.status_code == 422
    assert _registar(c, _email(), senha="curta").status_code == 422


def test_outra_origem_recusada():
    c = TestClient(app)
    r = c.post(
        "/api/auth/registar",
        json={"email": _email(), "senha": "senha-forte-1", "aceito_termos": True},
        headers={"Origin": "https://mau.exemplo"},
    )
    assert r.status_code == 403


def test_limite_de_tentativas():
    c = TestClient(app)
    corpo = {"email": _email(), "senha": "errada"}
    codigos = [c.post("/api/auth/entrar", json=corpo, headers=ORIGEM).status_code for _ in range(11)]
    assert codigos[:10] == [401] * 10
    assert codigos[10] == 429
