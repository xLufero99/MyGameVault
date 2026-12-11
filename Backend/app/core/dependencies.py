"""Dependencias comunes para endpoints autenticados."""

from __future__ import annotations

import uuid

import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy.orm import Session

from app.core.db import get_db
from app.core.security import decode_access_token
from app.users.models import User
from app.users.repository import UserRepository

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/auth/login")
optional_oauth2_scheme = OAuth2PasswordBearer(
    tokenUrl="/api/auth/login", auto_error=False
)


def _authentication_error() -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Token inválido o expirado",
        headers={"WWW-Authenticate": "Bearer"},
    )


def get_current_user(
    token: str = Depends(oauth2_scheme),
    session: Session = Depends(get_db),
) -> User:
    try:
        payload = decode_access_token(token)
        subject = payload.get("sub")
        if not isinstance(subject, str):
            raise _authentication_error()
        user_id = uuid.UUID(subject)
    except (jwt.InvalidTokenError, ValueError):
        raise _authentication_error() from None

    user = UserRepository(session).get(user_id)
    if user is None or user.deleted_at is not None:
        raise _authentication_error()
    return user


def get_optional_current_user(
    token: str | None = Depends(optional_oauth2_scheme),
    session: Session = Depends(get_db),
) -> User | None:
    if token is None:
        return None

    try:
        payload = decode_access_token(token)
        subject = payload.get("sub")
        if not isinstance(subject, str):
            raise _authentication_error()
        user_id = uuid.UUID(subject)
    except (jwt.InvalidTokenError, ValueError):
        raise _authentication_error() from None

    user = UserRepository(session).get(user_id)
    if user is None or user.deleted_at is not None:
        raise _authentication_error()
    return user


def require_admin(user: User = Depends(get_current_user)) -> User:
    if user.role.value != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Se requieren permisos de administrador",
        )
    return user
