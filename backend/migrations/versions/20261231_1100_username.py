"""Display name on users."""
from alembic import op
import sqlalchemy as sa

revision: str = "username20261231"
down_revision = "useravatar20261231"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("users", sa.Column("full_name", sa.String(120), nullable=True))


def downgrade() -> None:
    op.drop_column("users", "full_name")
