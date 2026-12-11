"""Servicio del módulo lists (scaffold, sin lógica de negocio todavía).

Cubrirá añadir juego a la lista (FR-15), cambiar status (FR-16), registrar
fechas de inicio/fin (FR-17), marcar favorito (FR-22) y las validaciones
BR-12 y BR-13.
"""

from __future__ import annotations

import uuid

from fastapi import HTTPException, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.games.models import Game
from app.lists.models import UserGameList
from app.lists.repository import UserGameListRepository


class UserGameListService:
    def __init__(self, repository: UserGameListRepository) -> None:
        self._repository = repository

    def add(self, user_id: uuid.UUID, game_id: uuid.UUID, **values) -> UserGameList:
        if self._repository._session.get(Game, game_id) is None:
            raise HTTPException(status_code=404, detail="Juego no encontrado")
        if self._repository.find_by_game(user_id, game_id) is not None:
            raise HTTPException(status_code=409, detail="El juego ya está en tu biblioteca")
        entry = UserGameList(user_id=user_id, game_id=game_id, **values)
        try:
            self._repository.add(entry)
            self._repository.commit()
            return entry
        except IntegrityError as exc:
            self._repository.rollback()
            raise HTTPException(status_code=409, detail="El juego ya está en tu biblioteca") from exc

    def update(self, entry: UserGameList, **values) -> UserGameList:
        for field, value in values.items():
            setattr(entry, field, value)
        if entry.start_date and entry.end_date and entry.end_date < entry.start_date:
            raise HTTPException(status_code=422, detail="end_date no puede ser anterior a start_date")
        self._repository.commit()
        return entry

    def delete(self, entry: UserGameList) -> None:
        self._repository.delete(entry)
        self._repository.commit()


def add_to_library(session: Session, user_id: uuid.UUID, **values) -> UserGameList:
    return UserGameListService(UserGameListRepository(session)).add(user_id, **values)
