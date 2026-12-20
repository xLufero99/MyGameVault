"""cache de trailers y gameplays de YouTube"""

import sqlalchemy as sa

from alembic import op

revision = "0002"
down_revision = "0001"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "game_videos",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("external_game_id", sa.String(length=100), nullable=False),
        sa.Column("video_type", sa.String(length=20), nullable=False),
        sa.Column("video_id", sa.String(length=30), nullable=False),
        sa.Column("title", sa.String(length=500), nullable=False),
        sa.Column("thumbnail_url", sa.String(length=500), nullable=True),
        sa.Column("channel_title", sa.String(length=255), nullable=True),
        sa.Column("fetched_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.PrimaryKeyConstraint("id", name="pk_game_videos"),
        sa.UniqueConstraint("external_game_id", "video_type", name="uq_game_videos_game_type"),
    )
    op.create_index("ix_game_videos_external_game_id", "game_videos", ["external_game_id"])


def downgrade() -> None:
    op.drop_index("ix_game_videos_external_game_id", table_name="game_videos")
    op.drop_table("game_videos")
