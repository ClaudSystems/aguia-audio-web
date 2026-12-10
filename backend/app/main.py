"""Servidor web do Águia.

Rotas:
  GET  /api/health   estado do serviço e da base de dados
  POST /api/auth/registar | entrar | sair, GET /api/auth/eu   contas e sessões
  POST /api/auth/recuperar | nova-senha   recuperação de conta por e-mail
  POST /api/auth/confirmar | reenviar-confirmacao   confirmação do e-mail (obrigatória)
  GET  /api/auth/config, POST /api/auth/google   entrar com Google
  GET  /api/teste, POST /api/teste/iniciar   teste Pro de 30 dias (um por conta)
  WS   /agent/ws     gateway dos agentes locais (por agora só hello/ping)

A autenticação dos agentes (desafio assinado pelo certificado de dispositivo)
e as restantes funções vêm nas próximas versões.
"""

import json

from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app import __version__
from app.assinatura import router as assinatura_router
from app.auth import router as auth_router
from app.config import get_settings
from app.db import db_ok
from app.teste import router as teste_router

settings = get_settings()

app = FastAPI(
    title="Águia web",
    version=__version__,
    # Swagger nunca público em produção (ver guia de deploy).
    docs_url=None if settings.is_production else "/api/docs",
    redoc_url=None,
    openapi_url=None if settings.is_production else "/api/openapi.json",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.aguia_public_origin],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router)
app.include_router(teste_router)
app.include_router(assinatura_router)


@app.get("/api/health")
def health() -> JSONResponse:
    database = "ok" if db_ok() else "erro"
    status = "ok" if database == "ok" else "degradado"
    return JSONResponse(
        {"status": status, "version": __version__, "database": database},
        status_code=200 if status == "ok" else 503,
    )


@app.websocket("/agent/ws")
async def agent_ws(ws: WebSocket) -> None:
    await ws.accept()
    await ws.send_json({"type": "hello", "server": "aguia-web", "version": __version__})
    try:
        while True:
            raw = await ws.receive_text()
            try:
                msg = json.loads(raw)
            except ValueError:
                await ws.send_json({"type": "error", "detail": "json inválido"})
                continue
            if msg.get("type") == "ping":
                await ws.send_json({"type": "pong"})
            else:
                await ws.send_json({"type": "error", "detail": "tipo não suportado"})
    except WebSocketDisconnect:
        return
