"""Repositorio del módulo games: única capa que accede a la BD.

Agrupa el acceso a catalog (Game, Genre, Platform) y a games_genres.
"""

from __future__ import annotations

import uuid

from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from app.games.models import Game, Genre, Platform
from app.ratings.models import Rating


class GameRepository:
    def __init__(self, session: Session) -> None:
        self._session = session

    def get(self, game_id: uuid.UUID) -> Game | None:
        return self._session.get(Game, game_id)

    def get_genre(self, genre_id: uuid.UUID) -> Genre | None:
        return self._session.get(Genre, genre_id)

    def get_platform(self, platform_id: uuid.UUID) -> Platform | None:
        return self._session.get(Platform, platform_id)

    def add(self, entity: Game | Genre | Platform) -> Game | Genre | Platform:
        self._session.add(entity)
        self._session.flush()
        return entity

    def delete(self, game: Game) -> None:
        self._session.delete(game)

    def commit(self) -> None:
        self._session.commit()

    def rollback(self) -> None:
        self._session.rollback()

    def list_catalog(
        self,
        *,
        page: int,
        size: int,
        search: str | None = None,
        genre_id: uuid.UUID | None = None,
        platform_id: uuid.UUID | None = None,
        year: int | None = None,
        sort: str = "title",
        descending: bool = False,
    ) -> tuple[list[tuple[Game, float]], int]:
        filters = []
        if search:
            pattern = f"%{search.strip()}%"
            filters.append(Game.title.ilike(pattern))
        if genre_id is not None:
            filters.append(Game.genres.any(Genre.id == genre_id))
        if platform_id is not None:
            filters.append(Game.platform_id == platform_id)
        if year is not None:
            filters.append(Game.year == year)

        count_query = select(func.count()).select_from(Game)
        if filters:
            count_query = count_query.where(*filters)
        total = self._session.scalar(count_query) or 0

        average_rating = func.coalesce(func.avg(Rating.value), 0.0).label("average_rating")
        query = (
            select(Game, average_rating)
            .outerjoin(Rating, Rating.game_id == Game.id)
            .options(selectinload(Game.platform), selectinload(Game.genres))
            .where(*filters)
            .group_by(Game.id)
        )
        sort_column = {
            "title": Game.title,
            "year": Game.year,
            "rating": average_rating,
        }.get(sort, Game.title)
        query = query.order_by(sort_column.desc() if descending else sort_column.asc())
        query = query.offset((page - 1) * size).limit(size)
        rows = self._session.execute(query).all()
        return [(game, float(rating)) for game, rating in rows], total
