"""Schemas Pydantic del módulo games (juegos + genres + platforms)."""

from __future__ import annotations

import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class GenreBase(BaseModel):
    name: str


class GenreRead(GenreBase):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID


class PlatformBase(BaseModel):
    name: str


class PlatformRead(PlatformBase):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID


class GameBase(BaseModel):
    title: str
    year: int
    synopsis: str | None = None
    developer: str | None = None
    platform_id: uuid.UUID
    external_id: str | None = None


class GameRead(GameBase):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    created_by: uuid.UUID
    created_at: datetime


class GameCatalogRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    title: str
    year: int
    synopsis: str | None = None
    developer: str | None = None
    platform: PlatformRead
    genres: list[GenreRead]
    average_rating: float = 0.0


class GameCatalogResponse(BaseModel):
    items: list[GameCatalogRead]
    total: int
    page: int
    size: int
    pages: int


class ExternalGameRead(BaseModel):
    external_id: int
    title: str
    released: str | None = None
    year: int | None = None
    cover: str | None = None
    rating: float = 0.0
    ratings_count: int = 0
    added: int = 0
    platforms: list[str] = Field(default_factory=list)
    genres: list[str] = Field(default_factory=list)


class ExternalGameResponse(BaseModel):
    items: list[ExternalGameRead]
    total: int
    page: int
    size: int


class GenreCreate(BaseModel):
    name: str = Field(min_length=1, max_length=50)


class PlatformCreate(BaseModel):
    name: str = Field(min_length=1, max_length=50)


class GameCreate(GameBase):
    genre_ids: list[uuid.UUID] = Field(min_length=1)


class GameUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=255)
    year: int | None = Field(default=None, ge=1950, le=2100)
    synopsis: str | None = None
    developer: str | None = Field(default=None, max_length=255)
    platform_id: uuid.UUID | None = None
    external_id: str | None = Field(default=None, max_length=100)
    genre_ids: list[uuid.UUID] | None = Field(default=None, min_length=1)
