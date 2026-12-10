"""assinaturas da versão online (licença do App Manager por conta)

Revision ID: 0006
Revises: 0005
Create Date: 2026-12-10
"""

import sqlalchemy as sa
from alembic import op

revision = "0006"
down_revision = "0005"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "assinaturas",
        sa.Column("id", sa.Integer, primary_key=True),
        sa.Column("conta_id", sa.Integer, sa.ForeignKey("contas.id", ondelete="CASCADE"), nullable=False, unique=True),
        sa.Column("chave", sa.String(64), nullable=False),
        sa.Column("ativacao_id", sa.String(64), nullable=False),
        sa.Column("certificado", sa.String(4096), nullable=False),
        sa.Column("renovar_url", sa.String(1024), nullable=True),
        sa.Column("ultimo_erro", sa.String(64), nullable=True),
        sa.Column("atualizada_em", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
    )


def downgrade() -> None:
    op.drop_table("assinaturas")
