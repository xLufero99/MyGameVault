"""Servicio del módulo reviews (scaffold, sin lógica de negocio todavía).

Cubrirá escribir/editar/borrar reviews (FR-19..FR-21), la unicidad por
usuario+juego (BR-08) y la propiedad del autor (BR-09, con borrado por Admin
en Phase 2).
"""

from __future__ import annotations

import uuid
from datetime import datetime, timezone

from fastapi import HTTPException
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.games.models import Game
from app.reviews.models import Review
from app.reviews.repository import ReviewRepository


class ReviewService:
    def __init__(self, repository: ReviewRepository) -> None:
        self._repository = repository

    def create_or_restore(self, user_id: uuid.UUID, game_id: uuid.UUID, content: str) -> Review:
        if self._repository._session.get(Game, game_id) is None:
            raise HTTPException(status_code=404, detail="Juego no encontrado")
        review = self._repository.get_for_user_game(user_id, game_id)
        if review is None:
            review = Review(user_id=user_id, game_id=game_id, content=content.strip())
            try:
                self._repository.add(review)
            except IntegrityError as exc:
                self._repository.rollback()
                raise HTTPException(status_code=409, detail="Ya existe una reseña para este juego") from exc
        else:
            review.content = content.strip()
            review.deleted_at = None
        self._repository.commit()
        return review

    def update(self, review: Review, content: str) -> Review:
        review.content = content.strip()
        self._repository.commit()
        return review

    def delete(self, review: Review) -> None:
        review.deleted_at = datetime.now(timezone.utc)
        self._repository.commit()


def create_review(session: Session, user_id: uuid.UUID, game_id: uuid.UUID, content: str) -> Review:
    return ReviewService(ReviewRepository(session)).create_or_restore(user_id, game_id, content)
