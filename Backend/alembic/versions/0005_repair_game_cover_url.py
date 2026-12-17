"""repair cover URL column for existing databases"""

from alembic import op

revision = "0005"
down_revision = "0004"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("ALTER TABLE games ADD COLUMN IF NOT EXISTS cover_url VARCHAR(500)")


def downgrade() -> None:
    op.execute("ALTER TABLE games DROP COLUMN IF EXISTS cover_url")
