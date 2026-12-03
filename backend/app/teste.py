"""Teste Pro de 30 dias do modo browser, um por conta.

Antes ficava só no browser (limpar os dados do site dava um teste novo).
Agora o início fica na conta; o modo motor continua com o teste do motor.
"""

from datetime import UTC, datetime, timedelta
from typing import Annotated

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.auth import conta_atual, verificar_origem
from app.db import get_db
from app.models import Conta

DIAS_TESTE = 30

router = APIRouter(prefix="/api/teste", tags=["teste"])


def _estado(conta: Conta) -> dict:
    """Mesmo formato que /api/trial/status do motor."""
    if conta.teste_inicio is None:
        return {"active": False, "started": False, "days_remaining": 0, "trial_duration_days": DIAS_TESTE}
    inicio = conta.teste_inicio if conta.teste_inicio.tzinfo else conta.teste_inicio.replace(tzinfo=UTC)
    restantes = (inicio + timedelta(days=DIAS_TESTE) - datetime.now(UTC)).total_seconds() / 86400
    return {
        "active": restantes > 0,
        "started": True,
        "days_remaining": max(0, int(restantes)),
        "trial_start": inicio.timestamp(),
        "trial_duration_days": DIAS_TESTE,
    }


@router.get("")
def estado(conta: Annotated[Conta, Depends(conta_atual)]) -> dict:
    return _estado(conta)


@router.post("/iniciar", dependencies=[Depends(verificar_origem)])
def iniciar(conta: Annotated[Conta, Depends(conta_atual)], db: Annotated[Session, Depends(get_db)]) -> dict:
    """Começa o teste na primeira vez; depois devolve só o estado (não reinicia)."""
    comecou = conta.teste_inicio is None
    if comecou:
        conta = db.merge(conta)
        conta.teste_inicio = datetime.now(UTC)
        db.commit()
    return {**_estado(conta), "started_now": comecou}
