"""User persona: region (country) and preferred story language.

Revision ID: 0004
Revises: 0003
Create Date: 2026-10-03
"""
from alembic import op
import sqlalchemy as sa

revision = "0004"
down_revision = "0003"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("users", sa.Column("region", sa.String(2), nullable=False, server_default=""))
    op.add_column("users", sa.Column("region_name", sa.Text(), nullable=False, server_default=""))
    op.add_column("users", sa.Column("story_language", sa.String(16), nullable=False, server_default="english"))


def downgrade() -> None:
    op.drop_column("users", "story_language")
    op.drop_column("users", "region_name")
    op.drop_column("users", "region")
