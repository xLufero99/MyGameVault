"""Schemas Pydantic del módulo reviews."""

from __future__ import annotations

import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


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


class ReviewCreate(BaseModel):
    game_id: uuid.UUID | None = None
    external_id: int | None = None
    content: str = Field(min_length=1, max_length=5000)


class ReviewUpdate(BaseModel):
    content: str = Field(min_length=1, max_length=5000)
