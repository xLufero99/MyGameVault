"""Búsqueda y caché de vídeos de YouTube para páginas de juegos."""

import json
from urllib.parse import urlencode
from urllib.request import urlopen

from fastapi import HTTPException, status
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
        "maxResults": 5,
        "relevanceLanguage": "es",
        "videoEmbeddable": "true",
        "videoSyndicated": "true",
    })
    try:
        with urlopen(f"https://www.googleapis.com/youtube/v3/search?{params}", timeout=8) as response:
            return json.load(response)
    except Exception as exc:
        raise HTTPException(status_code=502, detail="No se pudo consultar YouTube") from exc


def get_cached_or_search(session: Session, external_game_id: int, game_title: str) -> list[dict]:
    external_id = str(external_game_id)
    cached = list(session.query(GameVideo).filter(GameVideo.external_game_id == external_id).all())
    if cached:
        return [_serialize(video) for video in cached]

    found: list[GameVideo] = []
    for video_type, suffix in (("trailer", "trailer español"), ("gameplay", "gameplay español") ):
        results = _search(f"{game_title} {suffix}").get("items", [])
        if not results:
            continue
        item = results[0]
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
    session.commit()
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
