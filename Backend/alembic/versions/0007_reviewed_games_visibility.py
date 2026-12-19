"""add reviewed games visibility"""
from alembic import op
revision = "0007"
down_revision = "0006"
branch_labels = None
depends_on = None
def upgrade() -> None:
    op.execute("ALTER TABLE users ADD COLUMN IF NOT EXISTS reviewed_games_visibility profile_visibility NOT NULL DEFAULT 'public'")
def downgrade() -> None:
    op.execute("ALTER TABLE users DROP COLUMN IF EXISTS reviewed_games_visibility")
