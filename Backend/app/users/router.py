"""Rutas del módulo users."""

import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.db import get_db
from app.core.dependencies import get_optional_current_user, require_user
from app.users.models import User
from app.users.repository import UserRepository
from app.users.schemas import (
    TokenResponse,
    UserLogin,
    UserProfileRead,
    UserProfileUpdate,
    UserRead,
    UserRegister,
    UserStats,
)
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
            created_at=profile.created_at,
        )

    return UserProfileRead(
        id=profile.id,
        username=profile.username,
        avatar_url=profile.avatar_url,
        profile_visibility=profile.profile_visibility,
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
    )


@profile_router.delete("/me", status_code=status.HTTP_204_NO_CONTENT)
def delete_account(
    user: User = Depends(require_user),
    session: Session = Depends(get_db),
) -> None:
    delete_user_account(session, user)
