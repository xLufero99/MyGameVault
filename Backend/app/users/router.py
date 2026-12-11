"""Rutas del módulo users."""

from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.dependencies import get_current_user
from app.core.db import get_db
from app.users.schemas import TokenResponse, UserLogin, UserRead, UserRegister
from app.users.service import login_user, register_user
from app.users.models import User

router = APIRouter(tags=["auth"])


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
