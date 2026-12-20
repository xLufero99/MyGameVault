"""Rutas públicas y protegidas de reseñas."""

import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.db import get_db
from app.core.dependencies import get_optional_current_user, require_user
from app.games.models import Game
from app.games.service import ensure_game_from_rawg
from app.ratings.models import Rating
from app.ratings.repository import RatingRepository
from app.reviews.likes_models import ReviewLike
from app.reviews.models import Review
from app.reviews.repository import ReviewRepository
from app.reviews.schemas import (
    ReviewCreate,
    ReviewPublicRead,
    ReviewRatingCreate,
    ReviewRead,
    ReviewUpdate,
)
from app.reviews.service import ReviewService, create_review
from app.users.models import User

router = APIRouter(prefix="/reviews", tags=["reviews"])
REVIEW_NOT_FOUND = "Reseña no encontrada"


@router.get("/external/{external_id}", response_model=list[ReviewPublicRead])
def list_reviews_by_external_id(external_id: int, session: Session = Depends(get_db), current_user: User | None = Depends(get_optional_current_user)) -> list[dict]:
    game = session.query(Game).filter(Game.external_id == str(external_id)).first()
    if game is None:
        return []
    return ReviewRepository(session).list_for_game(game.id, current_user.id if current_user else None)


@router.post("/with-rating", status_code=status.HTTP_201_CREATED)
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


@router.get(
    "/games/{game_id}",
    response_model=list[ReviewPublicRead],
    responses={404: {"description": "Juego no encontrado"}},
)
def list_reviews(game_id: uuid.UUID, session: Session = Depends(get_db), current_user: User | None = Depends(get_optional_current_user)) -> list[dict]:
    if session.get(Game, game_id) is None:
        raise HTTPException(status_code=404, detail="Juego no encontrado")
    return ReviewRepository(session).list_for_game(game_id, current_user.id if current_user else None)


@router.post("", response_model=ReviewRead, status_code=status.HTTP_201_CREATED)
def add_review(
    payload: ReviewCreate,
    user: User = Depends(require_user),
    session: Session = Depends(get_db),
) -> Review:
    game_id = payload.game_id or ensure_game_from_rawg(session, payload.external_id, user.id).id
    return create_review(session, user.id, game_id, payload.content)


@router.patch(
    "/{review_id}",
    response_model=ReviewRead,
    responses={404: {"description": "Reseña no encontrada"}},
)
def update_review(
    review_id: uuid.UUID,
    payload: ReviewUpdate,
    user: User = Depends(require_user),
    session: Session = Depends(get_db),
) -> Review:
    repository = ReviewRepository(session)
    review = repository.get_for_user(review_id, user.id)
    if review is None or review.deleted_at is not None:
        raise HTTPException(status_code=404, detail=REVIEW_NOT_FOUND)
    if payload.content is not None:
        ReviewService(repository).update(review, payload.content)
    if payload.rating is not None:
        rating = RatingRepository(session).get_for_user_game(user.id, review.game_id)
        if rating is None:
            session.add(Rating(user_id=user.id, game_id=review.game_id, value=payload.rating))
        else:
            rating.value = payload.rating
    session.commit()
    return review


@router.delete(
    "/{review_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    responses={404: {"description": "Reseña no encontrada"}},
)
def delete_review(
    review_id: uuid.UUID,
    user: User = Depends(require_user),
    session: Session = Depends(get_db),
) -> None:
    repository = ReviewRepository(session)
    review = repository.get_for_user(review_id, user.id)
    if review is None or review.deleted_at is not None:
        raise HTTPException(status_code=404, detail=REVIEW_NOT_FOUND)
    ReviewService(repository).delete(review)


@router.post(
    "/{review_id}/like",
    status_code=status.HTTP_204_NO_CONTENT,
    responses={404: {"description": "Reseña no encontrada"}},
)
def like_review(review_id: uuid.UUID, user: User = Depends(require_user), session: Session = Depends(get_db)) -> None:
    review = session.get(Review, review_id)
    if review is None or review.deleted_at is not None:
        raise HTTPException(status_code=404, detail=REVIEW_NOT_FOUND)
    if session.scalar(select(ReviewLike).where(ReviewLike.review_id == review_id, ReviewLike.user_id == user.id)) is None:
        session.add(ReviewLike(review_id=review_id, user_id=user.id))
        session.commit()


@router.delete("/{review_id}/like", status_code=status.HTTP_204_NO_CONTENT)
def unlike_review(review_id: uuid.UUID, user: User = Depends(require_user), session: Session = Depends(get_db)) -> None:
    like = session.scalar(select(ReviewLike).where(ReviewLike.review_id == review_id, ReviewLike.user_id == user.id))
    if like is not None:
        session.delete(like)
        session.commit()
