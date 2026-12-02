"""recuperação de conta (nova senha por e-mail)

Revision ID: 0003
Revises: 0002
Create Date: 2026-12-02
"""

import sqlalchemy as sa
from alembic import op

revision = "0003"
down_revision = "0002"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "recuperacoes",
        sa.Column("id", sa.Integer, primary_key=True),
        # Só o SHA-256 do token; o token em claro vai apenas no link do e-mail.
        sa.Column("token_hash", sa.String(64), nullable=False, unique=True),
        sa.Column(
            "conta_id",
            sa.Integer,
            sa.ForeignKey("contas.id", ondelete="CASCADE"),
            nullable=False,
            index=True,
        ),
        sa.Column("criada_em", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("expira_em", sa.DateTime(timezone=True), nullable=False),
        sa.Column("usada_em", sa.DateTime(timezone=True), nullable=True),
    )


def downgrade() -> None:
    op.drop_table("recuperacoes")
