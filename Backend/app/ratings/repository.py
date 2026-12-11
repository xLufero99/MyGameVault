"""Repositorio del módulo ratings: única capa que accede a la BD."""

from __future__ import annotations

import uuid

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.ratings.models import Rating


class RatingRepository:
    def __init__(self, session: Session) -> None:
        self._session = session

    def get(self, rating_id: uuid.UUID) -> Rating | None:
        return self._session.get(Rating, rating_id)

    def get_for_user_game(self, user_id: uuid.UUID, game_id: uuid.UUID) -> Rating | None:
        statement = select(Rating).where(Rating.user_id == user_id, Rating.game_id == game_id)
        return self._session.scalar(statement)

    def summary(self, game_id: uuid.UUID) -> tuple[float, int]:
        statement = select(func.avg(Rating.value), func.count(Rating.id)).where(
            Rating.game_id == game_id
        )
        average, count = self._session.execute(statement).one()
        return float(average or 0), int(count or 0)

    def add(self, rating: Rating) -> Rating:
        self._session.add(rating)
        self._session.flush()
        return rating

    def commit(self) -> None:
        self._session.commit()

    def rollback(self) -> None:
        self._session.rollback()
