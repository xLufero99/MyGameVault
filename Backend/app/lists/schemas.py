"""Schemas Pydantic del módulo lists (user_game_list)."""

from __future__ import annotations

import uuid
from datetime import date, datetime

from pydantic import BaseModel, ConfigDict, model_validator

from app.lists.models import GameListStatus


class UserGameListBase(BaseModel):
    user_id: uuid.UUID
    game_id: uuid.UUID
    status: str
    favorite: bool = False
    start_date: date | None = None
    end_date: date | None = None


class UserGameListRead(UserGameListBase):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    updated_at: datetime
    external_id: int | None = None
    title: str | None = None
    year: int | None = None
    cover_url: str | None = None
    reviewed: bool = False
    reviewed: bool = False


class UserGameListCreate(BaseModel):
    game_id: uuid.UUID | None = None
    external_id: int | None = None
    status: GameListStatus = GameListStatus.PLAN_TO_PLAY
    favorite: bool = False
    start_date: date | None = None
    end_date: date | None = None

    @model_validator(mode="after")
    def validate_dates(self) -> "UserGameListCreate":
        if self.start_date and self.end_date and self.end_date < self.start_date:
            raise ValueError("end_date no puede ser anterior a start_date")
        return self


class UserGameListUpdate(BaseModel):
    status: GameListStatus | None = None
    favorite: bool | None = None
    start_date: date | None = None
    end_date: date | None = None

    @model_validator(mode="after")
    def validate_dates(self) -> "UserGameListUpdate":
        if self.start_date and self.end_date and self.end_date < self.start_date:
            raise ValueError("end_date no puede ser anterior a start_date")
        return self
