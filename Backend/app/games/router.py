"""Rutas públicas del catálogo de juegos."""

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.db import get_db
from app.games.repository import GameRepository
from app.games.schemas import GameCatalogRead, GameCatalogResponse

router = APIRouter(prefix="/games", tags=["games"])


@router.get("", response_model=GameCatalogResponse)
def list_games(
    page: int = Query(default=1, ge=1),
    size: int = Query(default=20, ge=1, le=50),
    search: str | None = Query(default=None, max_length=100),
    sort: str = Query(default="title", pattern="^(title|year|rating)$"),
    descending: bool = False,
    session: Session = Depends(get_db),
) -> GameCatalogResponse:
    rows, total = GameRepository(session).list_catalog(
        page=page,
        size=size,
        search=search,
        sort=sort,
        descending=descending,
    )
    items = [
        GameCatalogRead.model_validate(game).model_copy(update={"average_rating": rating})
        for game, rating in rows
    ]
    return GameCatalogResponse(
        items=items,
        total=total,
        page=page,
        size=size,
        pages=(total + size - 1) // size,
    )
