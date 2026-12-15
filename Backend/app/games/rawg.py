"""Cliente mínimo de RAWG; la API key nunca se expone al frontend."""

from __future__ import annotations

import json
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from urllib.request import Request, urlopen

from fastapi import HTTPException

from app.core.config import settings


PLATFORM_IDS = {
    "android": "21",
    "ios": "3",
    "pc": "4",
    "linux": "6",
    "macos": "5",
    "nintendo switch": "7",
    "playstation 4": "18",
    "playstation 5": "187",
    "xbox one": "1",
    "xbox series": "186",
}


def search_rawg_games(
    search: str | None,
    page: int,
    page_size: int,
    genre: str | None = None,
    platform: str | None = None,
    year: int | None = None,
) -> dict:
    if not settings.rawg_api_key:
        raise HTTPException(status_code=503, detail="RAWG_API_KEY no está configurada")

    query = {"key": settings.rawg_api_key, "page": page, "page_size": page_size}
    if search:
        query["search"] = search
    if genre:
        query["genres"] = genre.strip().lower().replace(" ", "-")
    if platform:
        platform_id = PLATFORM_IDS.get(platform.strip().lower())
        if platform_id:
            query["platforms"] = platform_id
    if year:
        query["dates"] = f"{year}-01-01,{year}-12-31"
    url = f"{settings.rawg_api_url.rstrip('/')}/games?{urlencode(query)}"
    request = Request(url, headers={"Accept": "application/json"})
    try:
        with urlopen(request, timeout=10) as response:
            return json.loads(response.read().decode("utf-8"))
    except (HTTPError, URLError, TimeoutError) as exc:
        raise HTTPException(status_code=502, detail="No se pudo consultar RAWG") from exc


def get_rawg_game(game_id: int) -> dict:
    if not settings.rawg_api_key:
        raise HTTPException(status_code=503, detail="RAWG_API_KEY no está configurada")
    url = f"{settings.rawg_api_url.rstrip('/')}/games/{game_id}?{urlencode({'key': settings.rawg_api_key})}"
    request = Request(url, headers={"Accept": "application/json"})
    try:
        with urlopen(request, timeout=10) as response:
            return json.loads(response.read().decode("utf-8"))
    except HTTPError as exc:
        if exc.code == 404:
            raise HTTPException(status_code=404, detail="Juego no encontrado en RAWG") from exc
        raise HTTPException(status_code=502, detail="No se pudo consultar RAWG") from exc
    except (URLError, TimeoutError) as exc:
        raise HTTPException(status_code=502, detail="No se pudo consultar RAWG") from exc


def get_rawg_resource(game_id: int, resource: str) -> dict:
    if resource not in {"screenshots", "movies"}:
        raise HTTPException(status_code=400, detail="Recurso RAWG no permitido")
    if not settings.rawg_api_key:
        raise HTTPException(status_code=503, detail="RAWG_API_KEY no está configurada")
    url = f"{settings.rawg_api_url.rstrip('/')}/games/{game_id}/{resource}?{urlencode({'key': settings.rawg_api_key})}"
    try:
        with urlopen(Request(url, headers={"Accept": "application/json"}), timeout=10) as response:
            return json.loads(response.read().decode("utf-8"))
    except HTTPError as exc:
        if exc.code == 404:
            raise HTTPException(status_code=404, detail="Recurso no encontrado en RAWG") from exc
        raise HTTPException(status_code=502, detail="No se pudo consultar RAWG") from exc
    except (URLError, TimeoutError) as exc:
        raise HTTPException(status_code=502, detail="No se pudo consultar RAWG") from exc
