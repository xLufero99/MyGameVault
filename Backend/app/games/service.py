"""Servicio del módulo games (scaffold, sin lógica de negocio todavía).

Cubrirá el catálogo (FR-01..FR-03, FR-39..FR-42), filtros por género,
plataforma y año, y la validación BR-15 (≥1 género antes de publicar).
"""

from __future__ import annotations

from app.games.models import Game, Genre, Platform
from app.games.rawg import get_rawg_game
from app.games.repository import GameRepository


def ensure_game_from_rawg(session, external_id: int, created_by) -> Game:
    existing = session.query(Game).filter(Game.external_id == str(external_id)).first()
    if existing is not None:
        return existing
    data = get_rawg_game(external_id)
    platform_name = next((item.get("platform", {}).get("name") for item in data.get("platforms", []) if item.get("platform")), "Unknown")
    platform = session.query(Platform).filter(Platform.name == platform_name).first()
    if platform is None:
        platform = Platform(name=platform_name)
        session.add(platform)
        session.flush()
    genres = []
    for item in data.get("genres", []):
        name = item.get("name")
        if name:
            genre = session.query(Genre).filter(Genre.name == name).first() or Genre(name=name)
            if genre.id is None:
                session.add(genre)
                session.flush()
            genres.append(genre)
    released = data.get("released")
    game = Game(title=data.get("name", "Sin título"), year=int(released[:4]) if released and released[:4].isdigit() else 2000, synopsis=data.get("description_raw"), developer=(data.get("developers") or [{}])[0].get("name"), platform_id=platform.id, external_id=str(external_id), created_by=created_by, genres=genres)
    session.add(game)
    session.commit()
    session.refresh(game)
    return game


class GameService:
    def __init__(self, repository: GameRepository) -> None:
        self._repository = repository
