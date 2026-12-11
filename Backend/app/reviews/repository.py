"""Repositorio del módulo reviews: única capa que accede a la BD."""

from __future__ import annotations

import uuid

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.reviews.models import Review


class ReviewRepository:
    def __init__(self, session: Session) -> None:
        self._session = session

    def get(self, review_id: uuid.UUID) -> Review | None:
        return self._session.get(Review, review_id)

    def get_for_user(self, review_id: uuid.UUID, user_id: uuid.UUID) -> Review | None:
        statement = select(Review).where(Review.id == review_id, Review.user_id == user_id)
        return self._session.scalar(statement)

    def get_for_user_game(self, user_id: uuid.UUID, game_id: uuid.UUID) -> Review | None:
        statement = select(Review).where(Review.user_id == user_id, Review.game_id == game_id)
        return self._session.scalar(statement)

    def list_for_game(self, game_id: uuid.UUID) -> list[Review]:
        statement = (
            select(Review)
            .where(Review.game_id == game_id, Review.deleted_at.is_(None))
            .order_by(Review.created_at.desc())
        )
        return list(self._session.scalars(statement))

    def add(self, review: Review) -> Review:
        self._session.add(review)
        self._session.flush()
        return review

    def commit(self) -> None:
        self._session.commit()

    def rollback(self) -> None:
        self._session.rollback()
