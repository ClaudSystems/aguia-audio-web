import uuid

from fastapi.testclient import TestClient

from app.main import app

ORIGEM = {"Origin": "https://aar.kwanga.cc"}


def _email() -> str:
    return f"t{uuid.uuid4().hex[:8]}@exemplo.com"


def _registar(c: TestClient, email: str, senha: str = "senha-forte-1"):
    return c.post(
        "/api/auth/registar",
        json={"email": email, "senha": senha, "aceito_termos": True},
        headers=ORIGEM,
    )


def test_registar_entrar_eu_sair():
    c = TestClient(app)
    email = _email()
    r = _registar(c, email.upper())
    assert r.status_code == 201, r.text
    assert r.json()["email"] == email
    assert c.get("/api/auth/eu").json()["email"] == email

    assert c.post("/api/auth/sair", headers=ORIGEM).status_code == 204
    assert c.get("/api/auth/eu").status_code == 401

    r = c.post("/api/auth/entrar", json={"email": email, "senha": "senha-forte-1"}, headers=ORIGEM)
    assert r.status_code == 200
    assert c.get("/api/auth/eu").status_code == 200


def test_cookie_httponly():
    c = TestClient(app)
    r = _registar(c, _email())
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
