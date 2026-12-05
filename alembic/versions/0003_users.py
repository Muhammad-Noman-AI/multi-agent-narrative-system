"""Kirdaar Studio accounts: users, daily usage, scenario owners and review, run owners.

Revision ID: 0003
Revises: 0002
Create Date: 2026-10-01
"""
from alembic import op
import sqlalchemy as sa

revision = "0003"
down_revision = "0002"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "users",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("email", sa.String(254), nullable=False, unique=True),
        sa.Column("name", sa.Text(), nullable=False, server_default=""),
        sa.Column("password_hash", sa.Text(), nullable=False),
        sa.Column("is_admin", sa.Boolean(), nullable=False, server_default="false"),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default="true"),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("last_seen_at", sa.DateTime(timezone=True), nullable=True),
    )
    op.create_table(
        "usage_events",
        sa.Column("id", sa.BigInteger(), primary_key=True),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("kind", sa.String(16), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
    )
    op.create_index("ix_usage_events_user_kind_time", "usage_events", ["user_id", "kind", "created_at"])

    op.add_column("scenarios", sa.Column("owner_id", sa.Integer(),
                                         sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=True))
    op.create_index("ix_scenarios_owner_id", "scenarios", ["owner_id"])
    op.add_column("scenarios", sa.Column("review_note", sa.Text(), nullable=False, server_default=""))

    op.add_column("story_runs", sa.Column("user_id", sa.Integer(),
                                          sa.ForeignKey("users.id", ondelete="SET NULL"), nullable=True))
    op.create_index("ix_story_runs_user_id", "story_runs", ["user_id"])


def downgrade() -> None:
    op.drop_index("ix_story_runs_user_id", table_name="story_runs")
    op.drop_column("story_runs", "user_id")
    op.drop_column("scenarios", "review_note")
    op.drop_index("ix_scenarios_owner_id", table_name="scenarios")
    op.drop_column("scenarios", "owner_id")
    op.drop_index("ix_usage_events_user_kind_time", table_name="usage_events")
    op.drop_table("usage_events")
    op.drop_table("users")
