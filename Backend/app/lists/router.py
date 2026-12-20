"""Rutas de la biblioteca personal."""

import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.db import get_db
from app.core.dependencies import require_user
from app.games.models import Game
from app.games.service import ensure_game_from_rawg
from app.lists.models import UserGameList
from app.lists.repository import UserGameListRepository
from app.lists.schemas import UserGameListCreate, UserGameListRead, UserGameListUpdate
from app.lists.service import UserGameListService, add_to_library
from app.reviews.models import Review
from app.users.models import User

router = APIRouter(prefix="/lists", tags=["library"])


def _read_entry(entry: UserGameList) -> UserGameListRead:
    result = UserGameListRead.model_validate(entry)
    if entry.game is None:
        return result
    external_id = int(entry.game.external_id) if entry.game.external_id and entry.game.external_id.isdigit() else None
    return result.model_copy(update={"external_id": external_id, "title": entry.game.title, "year": entry.game.year, "cover_url": entry.game.cover_url})


@router.post("", status_code=status.HTTP_201_CREATED)
def add_game(
    payload: UserGameListCreate,
    user: User = Depends(require_user),
    session: Session = Depends(get_db),
) -> UserGameListRead:
    entry = add_to_library(
        session,
        user.id,
        game_id=payload.game_id or ensure_game_from_rawg(session, payload.external_id, user.id).id,
        status=payload.status,
        favorite=payload.favorite,
        start_date=payload.start_date,
        end_date=payload.end_date,
    )
    return _read_entry(entry)


@router.get("")
def list_library(
    user: User = Depends(require_user), session: Session = Depends(get_db)
) -> list[UserGameListRead]:
    entries = UserGameListRepository(session).list_for_user(user.id)
    game_ids = [entry.game_id for entry in entries]
    reviewed_ids = set(session.scalars(select(Review.game_id).where(
        Review.user_id == user.id, Review.deleted_at.is_(None), Review.game_id.in_(game_ids)
    )).all()) if game_ids else set()
    result = [
        _read_entry(entry).model_copy(update={"reviewed": entry.game_id in reviewed_ids})
        for entry in entries
    ]
    listed_game_ids = {entry.game_id for entry in entries}
    reviews = session.execute(select(Review, Game).join(Game, Game.id == Review.game_id).where(Review.user_id == user.id, Review.deleted_at.is_(None))).all()
    for review, game in reviews:
        if review.game_id in listed_game_ids:
            continue
        external_id = int(game.external_id) if game.external_id and game.external_id.isdigit() else None
        result.append(UserGameListRead(id=review.id, user_id=user.id, game_id=review.game_id, status="pending", favorite=False, reviewed=True, updated_at=review.updated_at, external_id=external_id, title=game.title, year=game.year, cover_url=game.cover_url))
    return result


@router.patch("/{entry_id}", responses={404: {"description": "Elemento no encontrado"}})
def update_game(
    entry_id: uuid.UUID,
    payload: UserGameListUpdate,
    user: User = Depends(require_user),
    session: Session = Depends(get_db),
) -> UserGameListRead:
    repository = UserGameListRepository(session)
    entry = repository.get_for_user(entry_id, user.id)
    if entry is None:
        raise HTTPException(status_code=404, detail="Elemento no encontrado")
    values = payload.model_dump(exclude_unset=True)
    return _read_entry(UserGameListService(repository).update(entry, **values))


@router.delete(
    "/{entry_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    responses={404: {"description": "Elemento no encontrado"}},
)
def remove_game(
    entry_id: uuid.UUID,
    user: User = Depends(require_user),
    session: Session = Depends(get_db),
) -> None:
    repository = UserGameListRepository(session)
    entry = repository.get_for_user(entry_id, user.id)
    if entry is None:
        raise HTTPException(status_code=404, detail="Elemento no encontrado")
    UserGameListService(repository).delete(entry)
