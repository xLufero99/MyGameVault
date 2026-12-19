from __future__ import annotations

import time
from collections import defaultdict, deque

from fastapi import HTTPException, status

_attempts: dict[str, deque[float]] = defaultdict(deque)
WINDOW_SECONDS = 60
MAX_ATTEMPTS = 5


def check_rate_limit(*keys: str) -> None:
    now = time.monotonic()
    for key in keys:
        recent = _attempts[key]
        while recent and now - recent[0] >= WINDOW_SECONDS:
            recent.popleft()
        if len(recent) >= MAX_ATTEMPTS:
            raise HTTPException(status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                                detail="Demasiados intentos. Espera un minuto e inténtalo de nuevo.")
    for key in keys:
        _attempts[key].append(now)
