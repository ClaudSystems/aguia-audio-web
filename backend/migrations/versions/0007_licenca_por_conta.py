"""Códigos de checkout por conta e chave opcional na assinatura automática

Revision ID: 0007
Revises: 0006
Create Date: 2026-12-27
"""

import sqlalchemy as sa
from alembic import op

revision = "0007"
down_revision = "0006"
branch_labels = None
depends_on = None


def upgrade() -> None:
    with op.batch_alter_table("assinaturas") as batch:
        batch.alter_column("chave", existing_type=sa.String(64), nullable=True)
    op.create_table(
        "checkout_codigos",
        sa.Column("id", sa.Integer, primary_key=True),
        sa.Column("conta_id", sa.Integer, sa.ForeignKey("contas.id", ondelete="CASCADE"), nullable=False, index=True),
        sa.Column("codigo_hash", sa.String(64), nullable=False, unique=True),
        sa.Column("criado_em", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("expira_em", sa.DateTime(timezone=True), nullable=False),
        sa.Column("usado_em", sa.DateTime(timezone=True), nullable=True),
    )


def downgrade() -> None:
    op.drop_table("checkout_codigos")
    op.execute("DELETE FROM assinaturas WHERE chave IS NULL")
    with op.batch_alter_table("assinaturas") as batch:
        batch.alter_column("chave", existing_type=sa.String(64), nullable=False)
