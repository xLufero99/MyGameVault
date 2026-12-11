"""Repositorio del módulo lists: única capa que accede a la BD."""

from __future__ import annotations

import uuid

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.lists.models import UserGameList


class UserGameListRepository:
    def __init__(self, session: Session) -> None:
        self._session = session

    def get(self, entry_id: uuid.UUID) -> UserGameList | None:
        return self._session.get(UserGameList, entry_id)

    def get_for_user(self, entry_id: uuid.UUID, user_id: uuid.UUID) -> UserGameList | None:
        statement = select(UserGameList).where(
            UserGameList.id == entry_id, UserGameList.user_id == user_id
        )
        return self._session.scalar(statement)

    def list_for_user(self, user_id: uuid.UUID) -> list[UserGameList]:
        statement = (
            select(UserGameList)
            .where(UserGameList.user_id == user_id)
            .order_by(UserGameList.updated_at.desc())
        )
        return list(self._session.scalars(statement))

    def find_by_game(self, user_id: uuid.UUID, game_id: uuid.UUID) -> UserGameList | None:
        statement = select(UserGameList).where(
            UserGameList.user_id == user_id, UserGameList.game_id == game_id
        )
        return self._session.scalar(statement)

    def add(self, entry: UserGameList) -> UserGameList:
        self._session.add(entry)
        self._session.flush()
        return entry

    def delete(self, entry: UserGameList) -> None:
        self._session.delete(entry)

    def commit(self) -> None:
        self._session.commit()

    def rollback(self) -> None:
        self._session.rollback()
