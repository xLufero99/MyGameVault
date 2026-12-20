"""Rutas de ratings y promedios."""

from __future__ import annotations

import uuid

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.db import get_db
from app.core.dependencies import require_user
from app.games.models import Game
from app.games.service import ensure_game_from_rawg
from app.ratings.models import Rating
from app.ratings.repository import RatingRepository
from app.ratings.schemas import RatingCreate, RatingRead, RatingSummary
from app.ratings.service import upsert_rating
from app.users.models import User

router = APIRouter(prefix="/ratings", tags=["ratings"])


@router.post("", response_model=RatingRead)
def rate_game(
    payload: RatingCreate,
    user: User = Depends(require_user),
    session: Session = Depends(get_db),
) -> Rating:
    game_id = payload.game_id or ensure_game_from_rawg(session, payload.external_id, user.id).id
    return upsert_rating(session, user.id, game_id, payload.value)


@router.get(
    "/games/{game_id}/summary",
    responses={404: {"description": "Juego no encontrado"}},
)
def rating_summary(game_id: uuid.UUID, session: Session = Depends(get_db)) -> RatingSummary:
    if session.get(Game, game_id) is None:
        raise HTTPException(status_code=404, detail="Juego no encontrado")
    average, count = RatingRepository(session).summary(game_id)
    return RatingSummary(game_id=game_id, average=average, count=count)
