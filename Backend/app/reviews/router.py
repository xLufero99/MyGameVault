"""Rutas públicas y protegidas de reseñas."""

import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.db import get_db
from app.core.dependencies import require_user
from app.games.models import Game
from app.reviews.models import Review
from app.reviews.repository import ReviewRepository
from app.reviews.schemas import ReviewCreate, ReviewRead, ReviewUpdate
from app.reviews.service import ReviewService, create_review
from app.users.models import User
from app.games.service import ensure_game_from_rawg

router = APIRouter(prefix="/reviews", tags=["reviews"])


@router.get("/games/{game_id}", response_model=list[ReviewRead])
def list_reviews(game_id: uuid.UUID, session: Session = Depends(get_db)) -> list[Review]:
    if session.get(Game, game_id) is None:
        raise HTTPException(status_code=404, detail="Juego no encontrado")
    return ReviewRepository(session).list_for_game(game_id)


@router.post("", response_model=ReviewRead, status_code=status.HTTP_201_CREATED)
def add_review(
    payload: ReviewCreate,
    user: User = Depends(require_user),
    session: Session = Depends(get_db),
) -> Review:
    game_id = payload.game_id or ensure_game_from_rawg(session, payload.external_id, user.id).id
    return create_review(session, user.id, game_id, payload.content)


@router.patch("/{review_id}", response_model=ReviewRead)
def update_review(
    review_id: uuid.UUID,
    payload: ReviewUpdate,
    user: User = Depends(require_user),
    session: Session = Depends(get_db),
) -> Review:
    repository = ReviewRepository(session)
    review = repository.get_for_user(review_id, user.id)
    if review is None or review.deleted_at is not None:
        raise HTTPException(status_code=404, detail="Reseña no encontrada")
    return ReviewService(repository).update(review, payload.content)


@router.delete("/{review_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_review(
    review_id: uuid.UUID,
    user: User = Depends(require_user),
    session: Session = Depends(get_db),
) -> None:
    repository = ReviewRepository(session)
    review = repository.get_for_user(review_id, user.id)
    if review is None or review.deleted_at is not None:
        raise HTTPException(status_code=404, detail="Reseña no encontrada")
    ReviewService(repository).delete(review)
