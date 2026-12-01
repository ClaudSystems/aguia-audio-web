"""Contas com e-mail e senha e sessões por cookie.

- Senhas com Argon2id; nunca guardadas nem registadas em claro.
- Sessão: token aleatório no cookie HttpOnly; na base só o SHA-256.
- Pedidos que mudam estado vindos de outra origem são recusados.
- Limite simples de tentativas de login por IP (um só worker, ver guia).
"""

import hashlib
import secrets
import time
from collections import defaultdict, deque
from datetime import UTC, datetime, timedelta
from typing import Annotated

from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerifyMismatchError
from fastapi import APIRouter, Cookie, Depends, HTTPException, Request, Response
from pydantic import BaseModel, Field
from sqlalchemy import delete, func, select
from sqlalchemy.orm import Session

from app.config import get_settings
from app.db import get_db
from app.models import Conta, Sessao

COOKIE = "aguia_sessao"
DURACAO_SESSAO = timedelta(days=30)
MAX_TENTATIVAS = 10
JANELA_TENTATIVAS = 15 * 60  # segundos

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
    return conta


def _publica(conta: Conta) -> ContaPublica:
    return ContaPublica(id=conta.id, email=conta.email, email_verificado=conta.email_verificado)


@router.post("/registar", status_code=201, dependencies=[Depends(verificar_origem)])
def registar(
    dados: Registo,
    request: Request,
    response: Response,
    db: Annotated[Session, Depends(get_db)],
) -> ContaPublica:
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
    _abrir_sessao(db, conta, response)
    return _publica(conta)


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
