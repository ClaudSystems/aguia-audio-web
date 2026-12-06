import time

import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import rsa
from fastapi.testclient import TestClient

from app import google
from app.config import get_settings
from app.main import app
from tests.test_auth import ORIGEM, _email, _registar

CLIENT_ID = "teste.apps.googleusercontent.com"
_CHAVE = rsa.generate_private_key(public_exponent=65537, key_size=2048)


class _ChaveFalsa:
    key = _CHAVE.public_key()


class _JwksFalso:
    def get_signing_key_from_jwt(self, _token):
        return _ChaveFalsa()


@pytest.fixture(autouse=True)
def _google(monkeypatch):
    monkeypatch.setattr(get_settings(), "google_client_id", CLIENT_ID)
    monkeypatch.setattr(google, "_jwks", _JwksFalso())


def _token(email: str, **extra) -> str:
    agora = int(time.time())
    dados = {
        "iss": "https://accounts.google.com",
        "aud": CLIENT_ID,
        "sub": "1234567890",
        "email": email,
        "email_verified": True,
        "iat": agora,
        "exp": agora + 3600,
        **extra,
    }
    return jwt.encode(dados, _CHAVE, algorithm="RS256")


def _google_entrar(c: TestClient, credencial: str, termos: bool = True):
    return c.post("/api/auth/google", json={"credencial": credencial, "aceito_termos": termos}, headers=ORIGEM)


def test_config_mostra_client_id():
    assert TestClient(app).get("/api/auth/config").json() == {"google_client_id": CLIENT_ID}


def test_google_cria_conta_confirmada_e_entra():
    c = TestClient(app)
    email = _email()
    r = _google_entrar(c, _token(email.upper()))
    assert r.status_code == 200, r.text
    assert r.json()["email"] == email and r.json()["email_verificado"] is True
    assert c.get("/api/auth/eu").status_code == 200
    # conta nova exige aceitar os termos
    assert _google_entrar(TestClient(app), _token(_email()), termos=False).status_code == 422


def test_google_confirma_conta_por_confirmar_e_anula_a_senha():
    email = _email()
    _registar(TestClient(app), email)  # alguém registou com este e-mail mas não confirmou
    c = TestClient(app)
    assert _google_entrar(c, _token(email), termos=False).status_code == 200
    # a senha posta no registo por confirmar deixa de valer
    r = TestClient(app).post("/api/auth/entrar", json={"email": email, "senha": "senha-forte-1"}, headers=ORIGEM)
    assert r.status_code == 401


@pytest.mark.parametrize(
    "extra",
    [
        {"aud": "outra-app.apps.googleusercontent.com"},
        {"iss": "https://mau.exemplo"},
        {"exp": int(time.time()) - 3600},
    ],
)
def test_token_invalido_recusado(extra):
    assert _google_entrar(TestClient(app), _token(_email(), **extra)).status_code == 401


def test_email_nao_confirmado_pelo_google_recusado():
    assert _google_entrar(TestClient(app), _token(_email(), email_verified=False)).status_code == 403


def test_assinatura_falsa_recusada():
    outra = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    agora = int(time.time())
    falso = jwt.encode(
        {"iss": "accounts.google.com", "aud": CLIENT_ID, "sub": "1", "email": _email(),
         "email_verified": True, "iat": agora, "exp": agora + 60},
        outra, algorithm="RS256",
    )
    assert _google_entrar(TestClient(app), falso).status_code == 401


def test_sem_client_id_desligado(monkeypatch):
    monkeypatch.setattr(get_settings(), "google_client_id", "")
    assert _google_entrar(TestClient(app), _token(_email())).status_code == 503
