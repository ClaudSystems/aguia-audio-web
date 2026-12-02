"""Link de nova senha criado pelo administrador (quando o e-mail não chega).

Uso na VPS:
  docker compose exec aar-backend python -m app.repor_senha cliente@exemplo.com

Mostra o link (válido 1 hora) para enviar ao cliente por outro meio.
"""

import sys

from sqlalchemy import select

from app.auth import _normalizar_email, criar_link_recuperacao
from app.db import _session_factory
from app.models import Conta


def main() -> int:
    if len(sys.argv) != 2:
        print(__doc__)
        return 2
    email = _normalizar_email(sys.argv[1])
    with _session_factory()() as db:
        conta = db.scalar(select(Conta).where(Conta.email == email))
        if conta is None:
            print(f"Não existe conta com o e-mail {email}.")
            return 1
        print(criar_link_recuperacao(db, conta))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
