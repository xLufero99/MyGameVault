"""Búsqueda y caché de vídeos de YouTube para páginas de juegos."""

import json
import re
import unicodedata
from urllib.parse import urlencode
from urllib.request import urlopen

from fastapi import HTTPException, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.config import settings
from app.games.videos import GameVideo


def _search(query: str) -> dict:
    if not settings.youtube_api_key:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail="YouTube API no configurada")
    params = urlencode({
        "key": settings.youtube_api_key,
        "part": "snippet",
        "q": query,
        "type": "video",
        "order": "viewCount",
        "maxResults": 10,
        "relevanceLanguage": "es",
        "videoEmbeddable": "true",
        "videoSyndicated": "true",
    })
    try:
        with urlopen(f"https://www.googleapis.com/youtube/v3/search?{params}", timeout=8) as response:
            return json.load(response)
    except Exception as exc:
        raise HTTPException(status_code=502, detail="No se pudo consultar YouTube") from exc


def _tokens(value: str) -> set[str]:
    normalized = unicodedata.normalize("NFKD", value).encode("ascii", "ignore").decode().lower()
    stop_words = {"the", "and", "for", "with", "del", "los", "las", "una", "uno"}
    return {
        token for token in re.findall(r"[a-z0-9]+", normalized)
        if len(token) > 2 and token not in stop_words
    }


def _belongs_to_game(video_title: str, game_title: str) -> bool:
    game_tokens = _tokens(game_title)
    if not game_tokens:
        return False
    matches = _tokens(video_title) & game_tokens
    return matches == game_tokens


def get_cached_or_search(session: Session, external_game_id: int, game_title: str) -> list[dict]:
    external_id = str(external_game_id)
    cached = list(session.query(GameVideo).filter(GameVideo.external_game_id == external_id).all())
    invalid_cached = [video for video in cached if not _belongs_to_game(video.title, game_title)]
    for video in invalid_cached:
        session.delete(video)
    cached = [video for video in cached if video not in invalid_cached]
    found: list[GameVideo] = list(cached)
    existing_types = {video.video_type for video in cached}
    for video_type, suffix in (("trailer", "trailer español oficial"), ("gameplay", "gameplay español")):
        if video_type in existing_types:
            continue
        results = _search(f'"{game_title}" {suffix}').get("items", [])
        matching_results = [
            item for item in results
            if _belongs_to_game(item.get("snippet", {}).get("title", ""), game_title)
        ]
        if not matching_results:
            continue
        item = matching_results[0]
        snippet = item.get("snippet", {})
        video_id = item.get("id", {}).get("videoId")
        if not video_id:
            continue
        video = GameVideo(
            external_game_id=external_id,
            video_type=video_type,
            video_id=video_id,
            title=snippet.get("title", game_title),
            thumbnail_url=(snippet.get("thumbnails", {}).get("high") or snippet.get("thumbnails", {}).get("default") or {}).get("url"),
            channel_title=snippet.get("channelTitle"),
        )
        session.add(video)
        found.append(video)
    try:
        session.commit()
    except IntegrityError:
        # Dos visitas pueden descubrir el mismo juego al mismo tiempo. La
        # primera crea la fila y la segunda choca con la constraint única;
        # en ese caso usamos el resultado que ya quedó guardado.
        session.rollback()
        found = list(session.query(GameVideo).filter(GameVideo.external_game_id == external_id).all())
    return [_serialize(video) for video in found]


def _serialize(video: GameVideo) -> dict:
    return {
        "id": str(video.id),
        "type": video.video_type,
        "name": video.title,
        "video_id": video.video_id,
        "embed_url": f"https://www.youtube.com/embed/{video.video_id}",
        "watch_url": f"https://www.youtube.com/watch?v={video.video_id}",
        "preview": video.thumbnail_url,
        "channel_title": video.channel_title,
    }
