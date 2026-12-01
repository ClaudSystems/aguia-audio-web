"""sessões do site

Revision ID: 0002
Revises: 0001
Create Date: 2026-12-01
"""

import sqlalchemy as sa
from alembic import op

revision = "0002"
down_revision = "0001"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "sessoes",
        sa.Column("id", sa.Integer, primary_key=True),
        # Só o SHA-256 do token; o token em claro vive apenas no cookie do browser.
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
    )


def downgrade() -> None:
    op.drop_table("sessoes")
