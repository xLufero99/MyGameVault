"""Cliente mínimo de RAWG; la API key nunca se expone al frontend."""

from __future__ import annotations

import json
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from urllib.request import Request, urlopen

from fastapi import HTTPException

from app.core.config import settings


def search_rawg_games(search: str | None, page: int, page_size: int) -> dict:
    if not settings.rawg_api_key:
        raise HTTPException(status_code=503, detail="RAWG_API_KEY no está configurada")

    query = {"key": settings.rawg_api_key, "page": page, "page_size": page_size}
    if search:
        query["search"] = search
    url = f"{settings.rawg_api_url.rstrip('/')}/games?{urlencode(query)}"
    request = Request(url, headers={"Accept": "application/json"})
    try:
        with urlopen(request, timeout=10) as response:
            return json.loads(response.read().decode("utf-8"))
    except (HTTPError, URLError, TimeoutError) as exc:
        raise HTTPException(status_code=502, detail="No se pudo consultar RAWG") from exc
