# aguia-audio-web

Site do **Águia Audio Recorder**. O browser abre https://recorder.kwanga.cc, entra
com a conta e usa a **mesma interface do desktop**, que fala diretamente com o
**motor de gravação** instalado no PC (`http://127.0.0.1:8000`, repositório
`aguia-audio-recorder`). Se o motor não estiver instalado, o site mostra como o
instalar e continua sozinho quando ele arrancar. O áudio nunca sai do PC.
Especificação completa: documento "Guia de deploy da Águia na VPS".

Em produção: **https://recorder.kwanga.cc** (VPS kwanga.cc; nome interno da app `aar`: pasta /srv/aki/apps/aar, base aar, contentores aar-*). Até 2026-12-06 o endereço era aar.kwanga.cc, nunca divulgado e sem reencaminhamento.

| Pasta | O que tem |
|---|---|
| `backend/` | FastAPI: `/api/...` e o gateway WebSocket dos agentes em `/agent/ws`; migrações Alembic |
| `frontend/` | Interface do aguia-audio-recorder (React + Vite + Tailwind) com o portão do site em `src/web/` (login e verificação do motor) |
| `deploy/recorder.caddy` | Site do Caddy para `recorder.kwanga.cc` |

## Estado (v0.2.0)

- `GET /api/health`: estado do serviço e da base de dados (200 ou 503).
- Contas com e-mail e senha: `POST /api/auth/registar`, `POST /api/auth/entrar`,
  `POST /api/auth/sair`, `GET /api/auth/eu`. Senhas com Argon2id; sessão num
  cookie HttpOnly (30 dias), guardada na base só como SHA-256; pedidos de outra
  origem recusados; 10 tentativas por IP a cada 15 minutos.
- Site: entrar ou criar conta, procurar o motor em 127.0.0.1:8000 (ecrã de
  instalação se faltar) e depois a consola de gravação do desktop; rascunhos de
  `/privacidade` e `/termos`.
- O motor só aceita pedidos de https://recorder.kwanga.cc a partir da versão com
  `backend/web_access.py` (PR no aguia-audio-recorder); as versões antigas
  aceitam qualquer origem.
- `WS /agent/ws`: responde `hello` e `ping`/`pong`. A autenticação dos
  agentes (desafio assinado pelo certificado de dispositivo) ainda não existe.
- Migrações: `0001` tabela `contas`, `0002` tabela `sessoes`.
- `/api/docs` só existe fora de produção.

## Desenvolver

```bash
cd backend && python3.12 -m venv .venv && .venv/bin/pip install -r requirements-dev.txt
.venv/bin/alembic upgrade head && .venv/bin/uvicorn app.main:app --reload --port 8100
cd frontend && npm install && npm run dev                                    # :5173
```

A porta 8000 fica livre para o motor de gravação. Testes: `cd backend && pytest -q`. Tudo junto em Docker:
`docker compose -f docker-compose.dev.yml up --build` e abrir http://localhost:8080.

## Deploy na VPS kwanga.cc

A app vive em `/srv/aki/apps/aar` (modelo do repositório `aki-domain`). O
código é clonado para `apps/aar/src`; o `docker-compose.yml` da app usa
`src/backend` e `src/frontend`. As migrações correm sozinhas no arranque.

```bash
cd /srv/aki/apps/aar/src && git fetch --tags && git checkout vX.Y.Z
cd .. && docker compose up -d --build
curl -fsS https://recorder.kwanga.cc/api/health
```

Um só worker do Uvicorn de propósito: cada agente fica ligado a um processo.
