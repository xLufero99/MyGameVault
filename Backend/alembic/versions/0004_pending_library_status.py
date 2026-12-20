"""add separate pending library status"""

from alembic import op

revision = "0004"
down_revision = "0003"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute(
        """
        DO $$
        BEGIN
            IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'game_list_status') THEN
                CREATE TYPE game_list_status AS ENUM (
                    'playing', 'completed', 'on_hold', 'dropped', 'plan_to_play', 'pending'
                );
            ELSE
                ALTER TYPE game_list_status ADD VALUE IF NOT EXISTS 'pending';
            END IF;
        END $$;
        """
    )


def downgrade() -> None:
    # PostgreSQL no permite eliminar un valor de ENUM de forma segura. Mantener
    # `pending` evita conversiones destructivas en filas que ya lo utilizan.
    pass
