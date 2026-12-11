"""Servicio del módulo ratings (scaffold, sin lógica de negocio todavía).

Cubrirá puntuar de 1 a 10 (FR-18), el upsert por usuario+juego (BR-06) y la
recalcular del promedio (BR-10, opción 1: AVG al vuelo).
"""

from __future__ import annotations

import uuid

from fastapi import HTTPException
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.games.models import Game
from app.ratings.models import Rating
from app.ratings.repository import RatingRepository


class RatingService:
    def __init__(self, repository: RatingRepository) -> None:
        self._repository = repository

    def upsert(self, user_id: uuid.UUID, game_id: uuid.UUID, value: int) -> Rating:
        if self._repository._session.get(Game, game_id) is None:
            raise HTTPException(status_code=404, detail="Juego no encontrado")
        rating = self._repository.get_for_user_game(user_id, game_id)
        if rating is None:
            rating = Rating(user_id=user_id, game_id=game_id, value=value)
            try:
                self._repository.add(rating)
            except IntegrityError as exc:
                self._repository.rollback()
                raise HTTPException(status_code=409, detail="Ya existe un rating para este juego") from exc
        else:
            rating.value = value
        self._repository.commit()
        return rating


def upsert_rating(session: Session, user_id: uuid.UUID, game_id: uuid.UUID, value: int) -> Rating:
    return RatingService(RatingRepository(session)).upsert(user_id, game_id, value)
