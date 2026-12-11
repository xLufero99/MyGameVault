"""Servicio del módulo users (scaffold, sin lógica de negocio todavía).

Registrará/hará login (FR-12, FR-13), gestión de perfil y visibilidad (FR-23,
FR-24) y borrado de cuenta (FR-26, NFR-22).
"""

from __future__ import annotations

from fastapi import HTTPException, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.security import create_access_token, hash_password, verify_password
from app.users.models import User
from app.users.repository import UserRepository


class UserService:
    def __init__(self, repository: UserRepository) -> None:
        self._repository = repository

    def register(self, email: str, username: str, password: str) -> User:
        normalized_email = email.strip().lower()
        normalized_username = username.strip()

        if self._repository.email_exists(normalized_email):
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Email ya registrado")
        if self._repository.username_exists(normalized_username):
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Username ya registrado")

        user = User(
            email=normalized_email,
            username=normalized_username,
            password_hash=hash_password(password),
        )
        try:
            created_user = self._repository.add(user)
            self._repository.commit()
            return created_user
        except IntegrityError as exc:
            self._repository.rollback()
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Email o username ya registrado",
            ) from exc


def register_user(session: Session, email: str, username: str, password: str) -> User:
    return UserService(UserRepository(session)).register(email, username, password)


def login_user(session: Session, identifier: str, password: str) -> tuple[str, User]:
    repository = UserRepository(session)
    normalized_identifier = identifier.strip().lower()
    user = repository.find_by_email(normalized_identifier)
    if user is None:
        user = repository.find_by_username(identifier.strip())

    invalid_credentials = user is None or user.deleted_at is not None
    if invalid_credentials or not verify_password(password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Credenciales inválidas",
            headers={"WWW-Authenticate": "Bearer"},
        )

    token = create_access_token(
        user_id=str(user.id),
        email=user.email,
        username=user.username,
        role=user.role.value,
    )
    return token, user
