"""Schemas Pydantic del módulo users (scaffold mínimo, espejo de data-model.md)."""

from __future__ import annotations

import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator

from app.users.models import ProfileVisibility, UserRole
from app.users.username_policy import validate_username_policy


class UserBase(BaseModel):
    email: EmailStr
    username: str
    avatar_url: str | None = None
    bio: str | None = None
    role: UserRole = UserRole.USER
    profile_visibility: ProfileVisibility = ProfileVisibility.PUBLIC
    reviewed_games_visibility: ProfileVisibility = ProfileVisibility.PUBLIC


class UserRegister(BaseModel):
    email: EmailStr
    username: str = Field(min_length=3, max_length=30)
    password: str = Field(min_length=8, max_length=128)

    @field_validator("username")
    @classmethod
    def validate_username(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Username no puede estar vacío")
        return validate_username_policy(value)


class UserLogin(BaseModel):
    identifier: str = Field(min_length=3, max_length=255)
    password: str = Field(min_length=8, max_length=128)


class PasswordResetRequest(BaseModel):
    email: EmailStr


class PasswordResetConfirm(BaseModel):
    token: str = Field(min_length=20)
    password: str = Field(min_length=8, max_length=128)


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_in: int
    user: "UserRead"


class UserRead(UserBase):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    created_at: datetime
    deleted_at: datetime | None = None


class UserSearchRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    username: str
    avatar_url: str | None = None


class UserProfileRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    username: str
    avatar_url: str | None = None
    bio: str | None = None
    role: UserRole | None = None
    profile_visibility: ProfileVisibility
    reviewed_games_visibility: ProfileVisibility = ProfileVisibility.PUBLIC
    created_at: datetime
    email: EmailStr | None = None
    deleted_at: datetime | None = None


class UserProfileUpdate(BaseModel):
    avatar_url: str | None = Field(default=None, max_length=500)
    bio: str | None = Field(default=None, max_length=2000)
    profile_visibility: ProfileVisibility | None = None
    reviewed_games_visibility: ProfileVisibility | None = None


class UserStats(BaseModel):
    library_count: int = 0
    completed_count: int = 0
    favorite_count: int = 0
    ratings_count: int = 0
    reviews_count: int = 0
    favorite_genre: str | None = None


class PublicLibraryItem(BaseModel):
    game_id: uuid.UUID
    external_id: int | None = None
    title: str
    cover_url: str | None = None
    status: str
    favorite: bool = False
    reviewed: bool = False


class PublicLibraryCounts(BaseModel):
    playing: int = 0
    completed: int = 0
    plan_to_play: int = 0
    pending: int = 0
    on_hold: int = 0
    dropped: int = 0
    favorites: int = 0
    reviewed: int = 0


class PublicLibraryResponse(BaseModel):
    items: list[PublicLibraryItem]
    total: int
    page: int
    size: int
    pages: int
    counts: PublicLibraryCounts
    reviewed_private: bool = False
