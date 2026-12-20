"""Rutas públicas y administrativas del catálogo de juegos."""

import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.db import get_db
from app.core.dependencies import require_admin
from app.games.models import Game, Genre, Platform
from app.games.rawg import get_rawg_game, get_rawg_resource, search_rawg_games
from app.games.repository import GameRepository
from app.games.schemas import (
    ExternalGameRead,
    ExternalGameResponse,
    GameCatalogRead,
    GameCatalogResponse,
    GameCreate,
    GameRead,
    GameUpdate,
    GenreCreate,
    GenreRead,
    PlatformCreate,
    PlatformRead,
)
from app.games.youtube import get_cached_or_search
from app.users.models import User

router = APIRouter(prefix="/games", tags=["games"])
admin_router = APIRouter(prefix="/admin", tags=["admin"])


@router.get("/discover")
def discover_games(
    search: str | None = Query(default=None, max_length=100),
    page: int = Query(default=1, ge=1),
    size: int = Query(default=20, ge=1, le=40),
    genre: str | None = Query(default=None, max_length=50),
    platform: str | None = Query(default=None, max_length=50),
    year: int | None = Query(default=None, ge=1950, le=2100),
    ordering: str | None = Query(default=None, pattern="^(-rating|-released|-added)$"),
) -> ExternalGameResponse:
    data = search_rawg_games(search, page, size, genre, platform, year, ordering)
    items = []
    for game in data.get("results", []):
        released = game.get("released")
        items.append(
            ExternalGameRead(
                external_id=game["id"],
                title=game.get("name", "Sin título"),
                released=released,
                year=int(released[:4]) if released and released[:4].isdigit() else None,
                cover=game.get("background_image"),
                rating=game.get("rating") or 0.0,
                ratings_count=game.get("ratings_count") or 0,
                added=game.get("added") or 0,
                platforms=[
                    item["platform"]["name"]
                    for item in (game.get("platforms") or [])
                    if item.get("platform") and item["platform"].get("name")
                ],
                genres=[
                    genre["name"]
                    for genre in (game.get("genres") or [])
                    if genre.get("name")
                ],
            )
        )
    return ExternalGameResponse(
        items=items,
        total=data.get("count", 0),
        page=page,
        size=size,
    )


@router.get("/discover/{game_id}")
def discover_game_detail(game_id: int) -> dict:
    return get_rawg_game(game_id)


@router.get("/discover/{game_id}/screenshots")
def discover_game_screenshots(game_id: int) -> dict:
    return get_rawg_resource(game_id, "screenshots")


@router.get("/discover/{game_id}/movies")
def discover_game_movies(game_id: int) -> dict:
    return get_rawg_resource(game_id, "movies")


@router.get("/discover/{game_id}/youtube-videos")
def discover_game_youtube_videos(game_id: int, session: Session = Depends(get_db)) -> dict:
    game = get_rawg_game(game_id)
    return {"results": get_cached_or_search(session, game_id, game.get("name", "video game"))}


@router.get("")
def list_games(
    page: int = Query(default=1, ge=1),
    size: int = Query(default=20, ge=1, le=50),
    search: str | None = Query(default=None, max_length=100),
    genre_id: uuid.UUID | None = None,
    platform_id: uuid.UUID | None = None,
    year: int | None = Query(default=None, ge=1950, le=2100),
    sort: str = Query(default="title", pattern="^(title|year|rating)$"),
    descending: bool = False,
    session: Session = Depends(get_db),
) -> GameCatalogResponse:
    rows, total = GameRepository(session).list_catalog(
        page=page,
        size=size,
        search=search,
        genre_id=genre_id,
        platform_id=platform_id,
        year=year,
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


def _get_genres_or_404(repository: GameRepository, genre_ids: list[uuid.UUID]) -> list[Genre]:
    genres = [repository.get_genre(genre_id) for genre_id in set(genre_ids)]
    if len(genres) != len(genre_ids) or any(genre is None for genre in genres):
        raise HTTPException(status_code=404, detail="Uno o más géneros no existen")
    return [genre for genre in genres if genre is not None]


@admin_router.post(
    "/games",
    response_model=GameRead,
    status_code=status.HTTP_201_CREATED,
    responses={404: {"description": "La plataforma o un género no existe"}, 409: {"description": "El juego ya existe"}},
)
def create_game(
    payload: GameCreate,
    admin: User = Depends(require_admin),
    session: Session = Depends(get_db),
) -> Game:
    repository = GameRepository(session)
    if repository.get_platform(payload.platform_id) is None:
        raise HTTPException(status_code=404, detail="La plataforma no existe")
    game = Game(
        title=payload.title.strip(),
        year=payload.year,
        synopsis=payload.synopsis,
        developer=payload.developer,
        platform_id=payload.platform_id,
        external_id=payload.external_id,
        created_by=admin.id,
        genres=_get_genres_or_404(repository, payload.genre_ids),
    )

    try:
        repository.add(game)
        repository.commit()
        return game
    except IntegrityError as exc:
        repository.rollback()
        raise HTTPException(status_code=409, detail="El juego ya existe") from exc


@admin_router.post(
    "/games/import/{external_id}",
    response_model=GameRead,
    status_code=status.HTTP_201_CREATED,
    responses={
        409: {"description": "El juego ya fue importado"},
        422: {"description": "El juego no tiene géneros importables"},
    },
)
def import_rawg_game(
    external_id: int,
    admin: User = Depends(require_admin),
    session: Session = Depends(get_db),
) -> Game:
    repository = GameRepository(session)
    existing = session.query(Game).filter(Game.external_id == str(external_id)).first()
    if existing is not None:
        raise HTTPException(status_code=409, detail="El juego ya fue importado")

    rawg_game = get_rawg_game(external_id)
    platforms = rawg_game.get("platforms") or []
    platform_name = next(
        (item.get("platform", {}).get("name") for item in platforms if item.get("platform")),
        "Unknown",
    )
    platform = session.query(Platform).filter(Platform.name == platform_name).first()
    if platform is None:
        platform = repository.add(Platform(name=platform_name))

    genres = []
    for item in rawg_game.get("genres") or []:
        name = item.get("name")
        if not name:
            continue
        genre = session.query(Genre).filter(Genre.name == name).first()
        if genre is None:
            genre = repository.add(Genre(name=name))
        genres.append(genre)
    if not genres:
        raise HTTPException(status_code=422, detail="El juego no tiene géneros importables")

    released = rawg_game.get("released")
    game = Game(
        title=rawg_game.get("name", "Sin título"),
        year=int(released[:4]) if released and released[:4].isdigit() else 2000,
        synopsis=rawg_game.get("description_raw"),
        developer=(rawg_game.get("developers") or [{}])[0].get("name"),
        platform_id=platform.id,
        external_id=str(external_id),
        cover_url=rawg_game.get("background_image"),
        created_by=admin.id,
        platform=platform,
        genres=genres,
    )
    repository.add(game)
    repository.commit()
    return game


@admin_router.patch(
    "/games/{game_id}",
    response_model=GameRead,
    responses={404: {"description": "El juego o la plataforma no existe"}, 409: {"description": "El juego ya existe"}},
)
def update_game(
    game_id: uuid.UUID,
    payload: GameUpdate,
    _: User = Depends(require_admin),
    session: Session = Depends(get_db),
) -> Game:
    repository = GameRepository(session)
    game = repository.get(game_id)
    if game is None:
        raise HTTPException(status_code=404, detail="Juego no encontrado")
    changes = payload.model_dump(exclude_unset=True, exclude={"genre_ids"})
    for field, value in changes.items():
        if value is not None or field in {"synopsis", "developer", "external_id"}:
            setattr(game, field, value.strip() if isinstance(value, str) else value)
    if payload.genre_ids is not None:
        game.genres = _get_genres_or_404(repository, payload.genre_ids)
    if payload.platform_id is not None and repository.get_platform(payload.platform_id) is None:
        raise HTTPException(status_code=404, detail="La plataforma no existe")
    try:
        repository.commit()
        return game
    except IntegrityError as exc:
        repository.rollback()
        raise HTTPException(status_code=409, detail="El juego ya existe") from exc


@admin_router.delete(
    "/games/{game_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    responses={404: {"description": "Juego no encontrado"}},
)
def delete_game(
    game_id: uuid.UUID,
    _: User = Depends(require_admin),
    session: Session = Depends(get_db),
) -> None:
    repository = GameRepository(session)
    game = repository.get(game_id)
    if game is None:
        raise HTTPException(status_code=404, detail="Juego no encontrado")
    repository.delete(game)
    repository.commit()


@admin_router.post(
    "/genres",
    response_model=GenreRead,
    status_code=status.HTTP_201_CREATED,
    responses={409: {"description": "El género ya existe"}},
)
def create_genre(
    payload: GenreCreate,
    _: User = Depends(require_admin),
    session: Session = Depends(get_db),
) -> Genre:
    repository = GameRepository(session)
    genre = Genre(name=payload.name.strip())
    try:
        repository.add(genre)
        repository.commit()
        return genre
    except IntegrityError as exc:
        repository.rollback()
        raise HTTPException(status_code=409, detail="El género ya existe") from exc


@admin_router.post(
    "/platforms",
    response_model=PlatformRead,
    status_code=status.HTTP_201_CREATED,
    responses={409: {"description": "La plataforma ya existe"}},
)
def create_platform(
    payload: PlatformCreate,
    _: User = Depends(require_admin),
    session: Session = Depends(get_db),
) -> Platform:
    repository = GameRepository(session)
    platform = Platform(name=payload.name.strip())
    try:
        repository.add(platform)
        repository.commit()
        return platform
    except IntegrityError as exc:
        repository.rollback()
        raise HTTPException(status_code=409, detail="La plataforma ya existe") from exc
