from datetime import UTC, datetime, timedelta
from urllib.parse import parse_qs, urlparse

from fastapi.testclient import TestClient

from app import auth
from app.db import _session_factory
from app.main import app
from app.models import Recuperacao
from tests.test_auth import ORIGEM, _email
from tests.test_auth import _registar_confirmado as _registar


def _capturar(monkeypatch):
    enviados: list[tuple[str, str]] = []
    monkeypatch.setattr(auth, "_email_recuperacao", lambda para, link: enviados.append((para, link)))
    return enviados


def _token(link: str) -> str:
    return parse_qs(urlparse(link).query)["token"][0]


def test_recuperar_e_nova_senha(monkeypatch):
    enviados = _capturar(monkeypatch)
    email = _email()
    dono = TestClient(app)
    _registar(dono, email)  # sessão antiga, noutro "browser"

    c = TestClient(app)
    r = c.post("/api/auth/recuperar", json={"email": email.upper()}, headers=ORIGEM)
    assert r.status_code == 202
    assert len(enviados) == 1 and enviados[0][0] == email
    link = enviados[0][1]
    assert link.startswith("https://recorder.kwanga.cc/recuperar?token=")

    r = c.post("/api/auth/nova-senha", json={"token": _token(link), "senha": "outra-senha-2"}, headers=ORIGEM)
    assert r.status_code == 200, r.text
    assert r.json()["email_verificado"] is True
    assert c.get("/api/auth/eu").status_code == 200  # fica com sessão
    assert dono.get("/api/auth/eu").status_code == 401  # a sessão antiga terminou

    # senha antiga deixa de funcionar, a nova funciona
    assert c.post("/api/auth/entrar", json={"email": email, "senha": "senha-forte-1"}, headers=ORIGEM).status_code == 401
    assert c.post("/api/auth/entrar", json={"email": email, "senha": "outra-senha-2"}, headers=ORIGEM).status_code == 200

    # o link só serve uma vez
    r = c.post("/api/auth/nova-senha", json={"token": _token(link), "senha": "mais-uma-3"}, headers=ORIGEM)
    assert r.status_code == 400


def test_resposta_igual_para_email_inexistente(monkeypatch):
    enviados = _capturar(monkeypatch)
    c = TestClient(app)
    existe = _email()
    _registar(c, existe)
    a = c.post("/api/auth/recuperar", json={"email": existe}, headers=ORIGEM)
    b = c.post("/api/auth/recuperar", json={"email": _email()}, headers=ORIGEM)
    assert a.status_code == b.status_code == 202
    assert a.json() == b.json()
    assert len(enviados) == 1


def test_sem_reenvio_em_rajada_e_link_novo_anula_o_antigo(monkeypatch):
    enviados = _capturar(monkeypatch)
    c = TestClient(app)
    email = _email()
    _registar(c, email)
    c.post("/api/auth/recuperar", json={"email": email}, headers=ORIGEM)
    c.post("/api/auth/recuperar", json={"email": email}, headers=ORIGEM)
    assert len(enviados) == 1  # o segundo pedido, logo a seguir, não reenvia

    with _session_factory()() as db:
        conta_id = db.query(Recuperacao).filter(Recuperacao.token_hash == auth._hash_token(_token(enviados[0][1]))).one().conta_id
        db.query(Recuperacao).filter(Recuperacao.conta_id == conta_id).update(
            {Recuperacao.criada_em: datetime.now(UTC) - timedelta(minutes=5)}
        )
        db.commit()
    c.post("/api/auth/recuperar", json={"email": email}, headers=ORIGEM)
    assert len(enviados) == 2
    r = c.post("/api/auth/nova-senha", json={"token": _token(enviados[0][1]), "senha": "outra-senha-2"}, headers=ORIGEM)
    assert r.status_code == 400  # o primeiro link foi anulado pelo segundo
    r = c.post("/api/auth/nova-senha", json={"token": _token(enviados[1][1]), "senha": "outra-senha-2"}, headers=ORIGEM)
    assert r.status_code == 200


def test_link_expirado(monkeypatch):
    enviados = _capturar(monkeypatch)
    c = TestClient(app)
    email = _email()
    _registar(c, email)
    c.post("/api/auth/recuperar", json={"email": email}, headers=ORIGEM)
    token = _token(enviados[0][1])
    with _session_factory()() as db:
        db.query(Recuperacao).filter(Recuperacao.token_hash == auth._hash_token(token)).update(
            {Recuperacao.expira_em: datetime.now(UTC) - timedelta(minutes=1)}
        )
        db.commit()
    r = c.post("/api/auth/nova-senha", json={"token": token, "senha": "outra-senha-2"}, headers=ORIGEM)
    assert r.status_code == 400


def test_outra_origem_recusada():
    c = TestClient(app)
    r = c.post("/api/auth/recuperar", json={"email": "a@b.com"}, headers={"Origin": "https://mau.exemplo"})
    assert r.status_code == 403
