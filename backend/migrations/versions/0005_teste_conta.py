"""teste Pro de 30 dias guardado na conta

Revision ID: 0005
Revises: 0004
Create Date: 2026-12-03
"""

import sqlalchemy as sa
from alembic import op

revision = "0005"
down_revision = "0004"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("contas", sa.Column("teste_inicio", sa.DateTime(timezone=True), nullable=True))


def downgrade() -> None:
    op.drop_column("contas", "teste_inicio")
