from datetime import UTC, datetime, timedelta

from fastapi.testclient import TestClient

from app.db import _session_factory
from app.main import app
from app.models import Conta
from tests.test_auth import ORIGEM, _email
from tests.test_auth import _registar_confirmado as _registar


def test_teste_um_por_conta():
    c = TestClient(app)
    email = _email()
    _registar(c, email)
    assert c.get("/api/teste").json()["started"] is False

    r = c.post("/api/teste/iniciar", headers=ORIGEM).json()
    assert r["started_now"] is True and r["active"] is True and r["days_remaining"] == 29

    # outro browser, mesma conta: não há teste novo
    outro = TestClient(app)
    outro.post("/api/auth/entrar", json={"email": email, "senha": "senha-forte-1"}, headers=ORIGEM)
    r2 = outro.post("/api/teste/iniciar", headers=ORIGEM).json()
    assert r2["started_now"] is False and r2["trial_start"] == r["trial_start"]


def test_teste_expira():
    c = TestClient(app)
    email = _email()
    _registar(c, email)
    c.post("/api/teste/iniciar", headers=ORIGEM)
    with _session_factory()() as db:
        conta = db.query(Conta).filter(Conta.email == email).one()
        conta.teste_inicio = datetime.now(UTC) - timedelta(days=31)
        db.commit()
    r = c.get("/api/teste").json()
    assert r["started"] is True and r["active"] is False and r["days_remaining"] == 0


def test_teste_precisa_de_sessao():
    c = TestClient(app)
    assert c.get("/api/teste").status_code == 401
    assert c.post("/api/teste/iniciar", headers=ORIGEM).status_code == 401
