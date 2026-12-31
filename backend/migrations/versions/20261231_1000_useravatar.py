"""Profile photo on users."""
from alembic import op
import sqlalchemy as sa

revision: str = "useravatar20261231"
down_revision = "stage10piiredaction20261203"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("users", sa.Column("avatar", sa.Text(), nullable=True))


def downgrade() -> None:
    op.drop_column("users", "avatar")
