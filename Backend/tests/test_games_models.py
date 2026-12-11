from __future__ import annotations

from sqlalchemy import UniqueConstraint

from app.games.models import Game, Genre, Platform, games_genres


def test_game_declares_catalog_relationships() -> None:
    assert Game.platform.property.mapper.class_ is Platform
    assert Game.genres.property.mapper.class_ is Genre
    assert Genre.games.property.secondary is games_genres


def test_game_has_catalog_uniqueness_constraint() -> None:
    constraints = Game.__table__.constraints
    assert any(
        isinstance(constraint, UniqueConstraint)
        and {column.name for column in constraint.columns}
        == {"title", "year", "platform_id"}
        for constraint in constraints
    )
