"""New background art for the built-in scenarios (served from frontend/public/background/).

Scenario files are only imported into an empty database, so databases that already hold these
scenarios get the new pictures here.

Revision ID: 0005
Revises: 0004
Create Date: 2026-12-05
"""
from alembic import op
import sqlalchemy as sa

revision = "0005"
down_revision = "0004"
branch_labels = None
depends_on = None

BACKGROUNDS = {
    "rickshaw_accident": "/background/rickshaw-accident.jpg",
    "khaali_degche_aur_hungama": "/background/wedding-hall.jpg",
    "empty_buffet": "/background/wedding-hall.jpg",
}


def upgrade() -> None:
    stmt = sa.text("UPDATE scenarios SET background_image = :image WHERE id = :id")
    for scenario_id, image in BACKGROUNDS.items():
        op.execute(stmt.bindparams(image=image, id=scenario_id))


def downgrade() -> None:
    pass  # the old pictures are still in the database; pick them again in the Studio if needed
