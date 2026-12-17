"""Cliente mínimo de RAWG; la API key nunca se expone al frontend."""

from __future__ import annotations

import json
import time
from datetime import date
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

_DISCOVER_CACHE: dict[str, tuple[float, dict]] = {}
_DISCOVER_CACHE_TTL_SECONDS = 300
_DISCOVER_CACHE_MAX_ENTRIES = 100


def search_rawg_games(
    search: str | None,
    page: int,
    page_size: int,
    genre: str | None = None,
    platform: str | None = None,
    year: int | None = None,
    ordering: str | None = None,
) -> dict:
    if not settings.rawg_api_key:
        raise HTTPException(status_code=503, detail="RAWG_API_KEY no está configurada")

    # El catálogo debe priorizar lanzamientos recientes, no el orden popular
    # predeterminado de RAWG.
    query = {"key": settings.rawg_api_key, "page": page, "page_size": page_size}
    if ordering:
        query["ordering"] = ordering
    if search:
        query["search"] = search
    elif ordering == "-rating":
        # Evita que juegos de nicho con uno o dos votos perfectos dominen
        # el catálogo general. Las búsquedas concretas no usan este filtro.
        query["metacritic"] = "85,100"
    if genre:
        query["genres"] = genre.strip().lower().replace(" ", "-")
    if platform:
        platform_id = PLATFORM_IDS.get(platform.strip().lower())
        if platform_id:
            query["platforms"] = platform_id
    if year:
        end_date = min(date.today(), date(year, 12, 31))
        query["dates"] = f"{year}-01-01,{end_date.isoformat()}"
    else:
        # Evita que el catálogo mezcle lanzamientos anunciados para el futuro.
        query["dates"] = f"1950-01-01,{date.today().isoformat()}"
    cache_key = urlencode(sorted(query.items()))
    cached = _DISCOVER_CACHE.get(cache_key)
    now = time.monotonic()
    if cached and now - cached[0] < _DISCOVER_CACHE_TTL_SECONDS:
        return cached[1]
    if cached:
        _DISCOVER_CACHE.pop(cache_key, None)
    url = f"{settings.rawg_api_url.rstrip('/')}/games?{urlencode(query)}"
    request = Request(url, headers={"Accept": "application/json"})
    try:
        with urlopen(request, timeout=10) as response:
            data = json.loads(response.read().decode("utf-8"))
            if len(_DISCOVER_CACHE) >= _DISCOVER_CACHE_MAX_ENTRIES:
                oldest_key = min(_DISCOVER_CACHE, key=lambda key: _DISCOVER_CACHE[key][0])
                _DISCOVER_CACHE.pop(oldest_key, None)
            _DISCOVER_CACHE[cache_key] = (time.monotonic(), data)
            return data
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
