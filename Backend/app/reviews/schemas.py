"""Schemas Pydantic del módulo reviews."""

from __future__ import annotations

import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, model_validator


class ReviewBase(BaseModel):
    user_id: uuid.UUID
    game_id: uuid.UUID
    content: str = Field(min_length=1)


class ReviewRead(ReviewBase):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    created_at: datetime
    updated_at: datetime
    deleted_at: datetime | None = None


class ReviewPublicRead(BaseModel):
    id: uuid.UUID
    user_id: uuid.UUID
    username: str
    game_id: uuid.UUID
    rating: int | None = None
    content: str | None = None
    created_at: datetime
    updated_at: datetime
    likes_count: int = 0
    liked_by_current_user: bool = False


class ReviewCreate(BaseModel):
    game_id: uuid.UUID | None = None
    external_id: int | None = None
    content: str = Field(min_length=1, max_length=5000)


class ReviewRatingCreate(BaseModel):
    game_id: uuid.UUID | None = None
    external_id: int | None = None
    rating: int | None = Field(default=None, ge=1, le=10)
    content: str | None = Field(default=None, min_length=1, max_length=5000)

    @model_validator(mode="after")
    def validate_payload(self) -> "ReviewRatingCreate":
        if self.game_id is None and self.external_id is None:
            raise ValueError("game_id o external_id es obligatorio")
        if self.rating is None:
            raise ValueError("rating es obligatorio")
        return self


class ReviewUpdate(BaseModel):
    content: str | None = Field(default=None, min_length=1, max_length=5000)
    rating: int | None = Field(default=None, ge=1, le=10)
