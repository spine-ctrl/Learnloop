from __future__ import annotations

import math
from collections import defaultdict, deque
from threading import Lock
from time import monotonic

from app.core.errors import ApiError


class RateLimiter:
    def __init__(self) -> None:
        self._events: dict[str, deque[float]] = defaultdict(deque)
        self._lock = Lock()

    def check(self, key: str, limit: int, window_seconds: int) -> None:
        now = monotonic()
        cutoff = now - window_seconds
        with self._lock:
            events = self._events[key]
            while events and events[0] <= cutoff:
                events.popleft()
            if len(events) >= limit:
                retry_after = max(1, math.ceil(events[0] + window_seconds - now))
                raise ApiError(
                    429,
                    "RATE_LIMITED",
                    "Too many requests",
                    "Try again after the retry period.",
                    headers={"Retry-After": str(retry_after)},
                )
            events.append(now)

    def reset(self) -> None:
        with self._lock:
            self._events.clear()


rate_limiter = RateLimiter()


def enforce_rate_limit(key: str, limit: int, window_seconds: int) -> None:
    rate_limiter.check(key, limit, window_seconds)
