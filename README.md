# aguia-audio-web

Servidor web do **Águia Audio Recorder**: o site onde o cliente comanda o
agente instalado no seu PC. A VPS só orquestra; o áudio nunca sai do PC.
Especificação completa: documento "Guia de deploy da Águia na VPS".

Em produção: **https://aar.kwanga.cc** (VPS kwanga.cc, app `aar`).

| Pasta | O que tem |
|---|---|
| `backend/` | FastAPI: `/api/...` e o gateway WebSocket dos agentes em `/agent/ws`; migrações Alembic |
| `frontend/` | Site React (Vite), servido como ficheiros estáticos |
| `deploy/aar.caddy` | Site do Caddy para `aar.kwanga.cc` |

## Estado (v0.2.0)

- `GET /api/health`: estado do serviço e da base de dados (200 ou 503).
- Contas com e-mail e senha: `POST /api/auth/registar`, `POST /api/auth/entrar`,
  `POST /api/auth/sair`, `GET /api/auth/eu`. Senhas com Argon2id; sessão num
  cookie HttpOnly (30 dias), guardada na base só como SHA-256; pedidos de outra
  origem recusados; 10 tentativas por IP a cada 15 minutos.
- Site: entrar, criar conta, painel e rascunhos de `/privacidade` e `/termos`.
- `WS /agent/ws`: responde `hello` e `ping`/`pong`. A autenticação dos
  agentes (desafio assinado pelo certificado de dispositivo) ainda não existe.
- Migrações: `0001` tabela `contas`, `0002` tabela `sessoes`.
- `/api/docs` só existe fora de produção.

## Desenvolver

```bash
cd backend && python3.12 -m venv .venv && .venv/bin/pip install -r requirements-dev.txt
.venv/bin/alembic upgrade head && .venv/bin/uvicorn app.main:app --reload   # :8000
cd frontend && npm install && npm run dev                                    # :5173
```

Testes: `cd backend && pytest -q`. Tudo junto em Docker:
`docker compose -f docker-compose.dev.yml up --build` e abrir http://localhost:8080.

## Deploy na VPS kwanga.cc

A app vive em `/srv/aki/apps/aar` (modelo do repositório `aki-domain`). O
código é clonado para `apps/aar/src`; o `docker-compose.yml` da app usa
`src/backend` e `src/frontend`. As migrações correm sozinhas no arranque.

```bash
cd /srv/aki/apps/aar/src && git fetch --tags && git checkout vX.Y.Z
cd .. && docker compose up -d --build
curl -fsS https://aar.kwanga.cc/api/health
```

Um só worker do Uvicorn de propósito: cada agente fica ligado a um processo.
