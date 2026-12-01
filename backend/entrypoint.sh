#!/bin/sh
# Aplica as migrações e arranca a API.
# Um só worker: cada agente fica ligado a um processo (ver guia de deploy).
set -e
alembic upgrade head
exec uvicorn app.main:app --host 0.0.0.0 --port 8000 --workers 1 --proxy-headers --forwarded-allow-ips='*'
