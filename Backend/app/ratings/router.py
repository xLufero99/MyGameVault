"""Rutas de ratings y promedios."""

from __future__ import annotations

import uuid

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.db import get_db
from app.core.dependencies import get_current_user
from app.games.models import Game
from app.ratings.models import Rating
from app.ratings.repository import RatingRepository
from app.ratings.schemas import RatingCreate, RatingRead, RatingSummary
from app.ratings.service import upsert_rating
from app.users.models import User

router = APIRouter(prefix="/ratings", tags=["ratings"])


@router.post("", response_model=RatingRead)
def rate_game(
    payload: RatingCreate,
    user: User = Depends(get_current_user),
    session: Session = Depends(get_db),
) -> Rating:
    return upsert_rating(session, user.id, payload.game_id, payload.value)


@router.get("/games/{game_id}/summary", response_model=RatingSummary)
def rating_summary(game_id: uuid.UUID, session: Session = Depends(get_db)) -> RatingSummary:
    if session.get(Game, game_id) is None:
        raise HTTPException(status_code=404, detail="Juego no encontrado")
    average, count = RatingRepository(session).summary(game_id)
    return RatingSummary(game_id=game_id, average=average, count=count)
