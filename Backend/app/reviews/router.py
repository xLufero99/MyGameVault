"""Rutas públicas y protegidas de reseñas."""

import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.db import get_db
from app.core.dependencies import require_user
from app.games.models import Game
from app.reviews.models import Review
from app.reviews.repository import ReviewRepository
from app.reviews.schemas import ReviewCreate, ReviewPublicRead, ReviewRead, ReviewUpdate
from app.reviews.schemas import ReviewRatingCreate
from app.reviews.service import ReviewService, create_review
from app.users.models import User
from app.games.service import ensure_game_from_rawg
from app.ratings.models import Rating
from app.ratings.repository import RatingRepository

router = APIRouter(prefix="/reviews", tags=["reviews"])


@router.get("/external/{external_id}", response_model=list[ReviewPublicRead])
def list_reviews_by_external_id(external_id: int, session: Session = Depends(get_db)) -> list[dict]:
    game = session.query(Game).filter(Game.external_id == str(external_id)).first()
    if game is None:
        return []
    return ReviewRepository(session).list_for_game(game.id)


@router.post("/with-rating", response_model=dict, status_code=status.HTTP_201_CREATED)
def add_review_with_rating(
    payload: ReviewRatingCreate,
    user: User = Depends(require_user),
    session: Session = Depends(get_db),
) -> dict:
    game_id = payload.game_id or ensure_game_from_rawg(session, payload.external_id, user.id).id
    rating = None
    if payload.rating is not None:
        rating = RatingRepository(session).get_for_user_game(user.id, game_id)
        if rating is None:
            rating = Rating(user_id=user.id, game_id=game_id, value=payload.rating)
            session.add(rating)
        else:
            rating.value = payload.rating
    review = None
    if payload.content is not None:
        repository = ReviewRepository(session)
        review = repository.get_for_user_game(user.id, game_id)
        if review is None:
            review = Review(user_id=user.id, game_id=game_id, content=payload.content.strip())
            session.add(review)
        else:
            review.content = payload.content.strip()
            review.deleted_at = None
    session.commit()
    return {
        "game_id": game_id,
        "rating": {"value": rating.value} if rating is not None else None,
        "review": {"id": review.id, "content": review.content} if review is not None else None,
    }


@router.get("/games/{game_id}", response_model=list[ReviewPublicRead])
def list_reviews(game_id: uuid.UUID, session: Session = Depends(get_db)) -> list[dict]:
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
