"""Repositorio del módulo reviews: única capa que accede a la BD."""

from __future__ import annotations

import uuid

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.reviews.models import Review
from app.ratings.models import Rating
from app.users.models import User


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

    def list_for_game(self, game_id: uuid.UUID) -> list[dict]:
        ratings = self._session.execute(
            select(Rating, User.username)
            .join(User, User.id == Rating.user_id)
            .where(Rating.game_id == game_id)
        ).all()
        reviews = self._session.execute(
            select(Review, User.username)
            .join(User, User.id == Review.user_id)
            .where(Review.game_id == game_id, Review.deleted_at.is_(None))
        ).all()
        combined = {
            rating.user_id: {
                "id": rating.id,
                "user_id": rating.user_id,
                "username": username,
                "game_id": rating.game_id,
                "rating": rating.value,
                "content": None,
                "created_at": rating.created_at,
                "updated_at": rating.updated_at,
            }
            for rating, username in ratings
        }
        for review, username in reviews:
            item = combined.setdefault(review.user_id, {
                "id": review.id,
                "user_id": review.user_id,
                "username": username,
                "game_id": review.game_id,
                "rating": None,
                "content": None,
                "created_at": review.created_at,
                "updated_at": review.updated_at,
            })
            item.update({"id": review.id, "content": review.content, "created_at": review.created_at, "updated_at": review.updated_at})
        return sorted(combined.values(), key=lambda item: item["updated_at"], reverse=True)

    def add(self, review: Review) -> Review:
        self._session.add(review)
        self._session.flush()
        return review

    def commit(self) -> None:
        self._session.commit()

    def rollback(self) -> None:
        self._session.rollback()
