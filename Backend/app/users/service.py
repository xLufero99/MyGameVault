"""Servicio del módulo users (scaffold, sin lógica de negocio todavía).

Registrará/hará login (FR-12, FR-13), gestión de perfil y visibilidad (FR-23,
FR-24) y borrado de cuenta (FR-26, NFR-22).
"""

from __future__ import annotations

import uuid
from datetime import datetime, timezone

from fastapi import HTTPException, status
from sqlalchemy import desc, func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.security import create_access_token, hash_password, verify_password
from app.games.models import Game, Genre, games_genres
from app.lists.models import GameListStatus, UserGameList
from app.ratings.models import Rating
from app.reviews.models import Review
from app.users.models import ProfileVisibility, User
from app.users.repository import UserRepository
from app.users.username_policy import validate_username_policy


class UserService:
    def __init__(self, repository: UserRepository) -> None:
        self._repository = repository

    def register(self, email: str, username: str, password: str) -> User:
        normalized_email = email.strip().lower()
        normalized_username = validate_username_policy(username)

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

    def update_profile(
        self,
        user: User,
        *,
        avatar_url: str | None,
        bio: str | None,
        profile_visibility: ProfileVisibility | None,
        reviewed_games_visibility: ProfileVisibility | None = None,
    ) -> User:
        user.avatar_url = avatar_url
        user.bio = bio
        if profile_visibility is not None:
            user.profile_visibility = profile_visibility
        if reviewed_games_visibility is not None:
            user.reviewed_games_visibility = reviewed_games_visibility
        self._repository.commit()
        return user

    def delete_account(self, user: User) -> None:
        user.deleted_at = datetime.now(timezone.utc)
        self._repository.commit()


def register_user(session: Session, email: str, username: str, password: str) -> tuple[str, User]:
    user = UserService(UserRepository(session)).register(email, username, password)
    token = create_access_token(
        user_id=str(user.id),
        email=user.email,
        username=user.username,
        role=user.role.value,
    )
    return token, user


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


def update_user_profile(
    session: Session,
    user: User,
    *,
    avatar_url: str | None,
    bio: str | None,
    profile_visibility: ProfileVisibility | None,
    reviewed_games_visibility: ProfileVisibility | None = None,
) -> User:
    return UserService(UserRepository(session)).update_profile(
        user,
        avatar_url=avatar_url,
        bio=bio,
        profile_visibility=profile_visibility,
        reviewed_games_visibility=reviewed_games_visibility,
    )


def delete_user_account(session: Session, user: User) -> None:
    UserService(UserRepository(session)).delete_account(user)


def get_user_stats(session: Session, user_id: uuid.UUID) -> dict[str, int | str | None]:
    def count(query) -> int:
        return int(session.scalar(query) or 0)

    favorite_genre = session.execute(
        select(Genre.name)
        .join(games_genres, games_genres.c.genre_id == Genre.id)
        .join(Game, Game.id == games_genres.c.game_id)
        .join(UserGameList, UserGameList.game_id == Game.id)
        .where(UserGameList.user_id == user_id)
        .group_by(Genre.id, Genre.name)
        .order_by(desc(func.count(UserGameList.id)), Genre.name)
        .limit(1)
    ).scalar_one_or_none()

    return {
        "library_count": count(
            select(func.count()).select_from(UserGameList).where(UserGameList.user_id == user_id)
        ),
        "completed_count": count(
            select(func.count())
            .select_from(UserGameList)
            .where(
                UserGameList.user_id == user_id,
                UserGameList.status == GameListStatus.COMPLETED,
            )
        ),
        "favorite_count": count(
            select(func.count())
            .select_from(UserGameList)
            .where(UserGameList.user_id == user_id, UserGameList.favorite.is_(True))
        ),
        "ratings_count": count(
            select(func.count()).select_from(Rating).where(Rating.user_id == user_id)
        ),
        "reviews_count": count(
            select(func.count())
            .select_from(Review)
            .where(Review.user_id == user_id, Review.deleted_at.is_(None))
        ),
        "favorite_genre": favorite_genre,
    }
