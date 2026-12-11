"""Rutas del módulo users."""

import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.dependencies import get_current_user, get_optional_current_user
from app.core.db import get_db
from app.users.schemas import (
    TokenResponse,
    UserLogin,
    UserProfileRead,
    UserRead,
    UserRegister,
)
from app.users.service import login_user, register_user
from app.users.models import User
from app.users.repository import UserRepository

router = APIRouter(tags=["auth"])
profile_router = APIRouter(prefix="/users", tags=["users"])


@router.post("/register", response_model=UserRead, status_code=status.HTTP_201_CREATED)
def register(payload: UserRegister, session: Session = Depends(get_db)) -> UserRead:
    return register_user(session, payload.email, payload.username, payload.password)


@router.post("/login", response_model=TokenResponse)
def login(payload: UserLogin, session: Session = Depends(get_db)) -> TokenResponse:
    token, user = login_user(session, payload.identifier, payload.password)
    return TokenResponse(
        access_token=token,
        expires_in=60 * settings.access_token_expire_minutes,
        user=user,
    )


@router.get("/me", response_model=UserRead)
def current_user(user: User = Depends(get_current_user)) -> User:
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
    if is_owner or profile.profile_visibility.value == "public":
        return UserProfileRead.model_validate(profile)

    return UserProfileRead(
        id=profile.id,
        username=profile.username,
        avatar_url=profile.avatar_url,
        profile_visibility=profile.profile_visibility,
        created_at=profile.created_at,
    )
