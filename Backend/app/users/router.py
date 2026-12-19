"""Rutas del módulo users."""

import uuid
from math import ceil

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.db import get_db
from app.core.dependencies import get_optional_current_user, require_user
from app.users.models import User
from app.users.repository import UserRepository
from app.users.schemas import (
    PublicLibraryCounts,
    PublicLibraryItem,
    PublicLibraryResponse,
    TokenResponse,
    UserLogin,
    UserProfileRead,
    UserProfileUpdate,
    UserRead,
    UserRegister,
    UserStats,
)
from app.lists.models import GameListStatus, UserGameList
from app.games.models import Game
from app.reviews.models import Review
from app.users.service import (
    delete_user_account,
    get_user_stats,
    login_user,
    register_user,
    update_user_profile,
)

router = APIRouter(tags=["auth"])
profile_router = APIRouter(prefix="/users", tags=["users"])


@router.post("/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
def register(payload: UserRegister, session: Session = Depends(get_db)) -> TokenResponse:
    token, user = register_user(session, payload.email, payload.username, payload.password)
    return TokenResponse(
        access_token=token,
        expires_in=60 * settings.access_token_expire_minutes,
        user=user,
    )


@router.post("/login", response_model=TokenResponse)
def login(payload: UserLogin, session: Session = Depends(get_db)) -> TokenResponse:
    token, user = login_user(session, payload.identifier, payload.password)
    return TokenResponse(
        access_token=token,
        expires_in=60 * settings.access_token_expire_minutes,
        user=user,
    )


@router.get("/me", response_model=UserRead)
def current_user(user: User = Depends(require_user)) -> User:
    return user


@profile_router.get("/{user_id}", response_model=UserProfileRead)
def get_profile(
    user_id: uuid.UUID,
    viewer: User | None = Depends(get_optional_current_user),
    session: Session = Depends(get_db),
) -> UserProfileRead:
    profile = UserRepository(session).get(user_id)
    if profile is None or profile.deleted_at is not None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Usuario no encontrado")

    is_owner = viewer is not None and viewer.id == profile.id
    if is_owner:
        return UserProfileRead.model_validate(profile)

    # Nunca exponemos el email de otro usuario, ni siquiera en perfiles públicos.
    # El esquema público conserva solo los campos seguros para el frontend.
    if profile.profile_visibility.value == "public":
        return UserProfileRead(
            id=profile.id,
            username=profile.username,
            avatar_url=profile.avatar_url,
            bio=profile.bio,
            profile_visibility=profile.profile_visibility,
            reviewed_games_visibility=profile.reviewed_games_visibility,
            created_at=profile.created_at,
        )

    return UserProfileRead(
        id=profile.id,
        username=profile.username,
        avatar_url=profile.avatar_url,
        profile_visibility=profile.profile_visibility,
        reviewed_games_visibility=profile.reviewed_games_visibility,
        created_at=profile.created_at,
    )


@profile_router.get("/{user_id}/stats", response_model=UserStats)
def profile_stats(
    user_id: uuid.UUID,
    viewer: User | None = Depends(get_optional_current_user),
    session: Session = Depends(get_db),
) -> UserStats:
    profile = UserRepository(session).get(user_id)
    if profile is None or profile.deleted_at is not None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Usuario no encontrado")
    is_owner = viewer is not None and viewer.id == profile.id
    if profile.profile_visibility.value != "public" and not is_owner:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Perfil privado")
    return UserStats(**get_user_stats(session, user_id))


@profile_router.get("/{user_id}/library", response_model=PublicLibraryResponse)
def public_library(
    user_id: uuid.UUID,
    page: int = Query(default=1, ge=1),
    size: int = Query(default=24, ge=1, le=100),
    viewer: User | None = Depends(get_optional_current_user),
    session: Session = Depends(get_db),
) -> PublicLibraryResponse:
    profile = UserRepository(session).get(user_id)
    if profile is None or profile.deleted_at is not None:
        raise HTTPException(status_code=404, detail="Usuario no encontrado")
    is_owner = viewer is not None and viewer.id == profile.id
    if profile.profile_visibility.value != "public" and not is_owner:
        raise HTTPException(status_code=403, detail="Perfil privado")
    if profile.reviewed_games_visibility.value != "public" and not is_owner:
        raise HTTPException(status_code=403, detail="Juegos reseñados privados")

    base = select(UserGameList).where(UserGameList.user_id == user_id)
    total = session.scalar(select(func.count()).select_from(base.subquery())) or 0
    rows = session.scalars(
        base.join(Game, UserGameList.game_id == Game.id)
        .order_by(UserGameList.updated_at.desc())
        .offset((page - 1) * size).limit(size)
    ).all()
    counts = {
        "playing": 0, "completed": 0, "plan_to_play": 0, "pending": 0,
        "on_hold": 0, "dropped": 0, "favorites": 0, "reviewed": 0,
    }
    all_rows = session.scalars(base).all()
    game_ids = [row.game_id for row in all_rows]
    reviewed_ids = set(session.scalars(select(Review.game_id).where(
        Review.user_id == user_id, Review.deleted_at.is_(None), Review.game_id.in_(game_ids)
    )).all()) if game_ids else set()
    for row in all_rows:
        counts[row.status.value] += 1
        counts["favorites"] += int(row.favorite)
        counts["reviewed"] += int(row.game_id in reviewed_ids)
    items = []
    for row in rows:
        external_id = int(row.game.external_id) if row.game and row.game.external_id and row.game.external_id.isdigit() else None
        items.append(PublicLibraryItem(
            game_id=row.game_id,
            external_id=external_id,
            title=row.game.title,
            cover_url=row.game.cover_url,
            status=row.status.value,
            favorite=row.favorite,
            reviewed=row.game_id in reviewed_ids,
        ))
    listed_game_ids = {item.game_id for item in items}
    review_rows = session.execute(select(Review, Game).join(Game, Game.id == Review.game_id).where(Review.user_id == user_id, Review.deleted_at.is_(None))).all()
    review_only = [(review, game) for review, game in review_rows if review.game_id not in {row.game_id for row in all_rows}]
    counts["reviewed"] += len(review_only)
    total += len(review_only)
    for review, game in review_rows:
        if review.game_id in listed_game_ids:
            continue
        external_id = int(game.external_id) if game.external_id and game.external_id.isdigit() else None
        items.append(PublicLibraryItem(game_id=review.game_id, external_id=external_id, title=game.title, cover_url=game.cover_url, status="reviewed", favorite=False, reviewed=True))
    return PublicLibraryResponse(items=items, total=total, page=page, size=size, pages=ceil(total / size) if total else 0, counts=PublicLibraryCounts(**counts))


@profile_router.patch("/me", response_model=UserRead)
def update_profile(
    payload: UserProfileUpdate,
    user: User = Depends(require_user),
    session: Session = Depends(get_db),
) -> User:
    return update_user_profile(
        session,
        user,
        avatar_url=payload.avatar_url if "avatar_url" in payload.model_fields_set else user.avatar_url,
        bio=payload.bio if "bio" in payload.model_fields_set else user.bio,
        profile_visibility=(
            payload.profile_visibility
            if "profile_visibility" in payload.model_fields_set
            else user.profile_visibility
        ),
        reviewed_games_visibility=(payload.reviewed_games_visibility if "reviewed_games_visibility" in payload.model_fields_set else user.reviewed_games_visibility),
    )


@profile_router.delete("/me", status_code=status.HTTP_204_NO_CONTENT)
def delete_account(
    user: User = Depends(require_user),
    session: Session = Depends(get_db),
) -> None:
    delete_user_account(session, user)
