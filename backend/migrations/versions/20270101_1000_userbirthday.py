"""Optional birthday (month and day only) on users."""
from alembic import op
import sqlalchemy as sa

revision: str = "userbirthday20270101"
down_revision = "username20261231"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("users", sa.Column("birthday", sa.String(5), nullable=True))


def downgrade() -> None:
    op.drop_column("users", "birthday")
