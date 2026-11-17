"""In-memory sliding-window rate limiter for the AI assistant.

Tracks request counts per key (user id or ip address) inside a configurable time window.
Keys that exceed the limit receive a 429 response.  This is a simple in-memory
implementation suitable for development and single-process deployments; a production
deployment behind multiple workers would use Redis instead.
"""
from __future__ import annotations

import time
from collections import defaultdict
from dataclasses import dataclass, field


@dataclass
class _Window:
    """Sliding window of request timestamps."""
    timestamps: list[float] = field(default_factory=list)


class RateLimiter:
    """Per-key sliding-window rate limiter.

    Parameters
    ----------
    max_requests:
        How many requests a key may make inside *window_seconds*.
    window_seconds:
        Length of the sliding window in seconds.
    """

    def __init__(self, max_requests: int, window_seconds: int) -> None:
        self._max = max_requests
        self._window = window_seconds
        self._buckets: dict[str, _Window] = defaultdict(_Window)

    # -- public API ---------------------------------------------------------

    def is_allowed(self, key: str) -> bool:
        """Return ``True`` if *key* may make another request right now."""
        self._prune(time.monotonic())
        bucket = self._buckets[key]
        return len(bucket.timestamps) < self._max

    def record(self, key: str) -> None:
        """Record a new request for *key*."""
        self._buckets[key].timestamps.append(time.monotonic())

    def remaining(self, key: str) -> int:
        """How many requests *key* still has left in the current window."""
        self._prune(time.monotonic())
        return max(0, self._max - len(self._buckets[key].timestamps))

    def reset(self) -> None:
        """Clear all buckets — useful in tests."""
        self._buckets.clear()

    # -- internals ----------------------------------------------------------

    def _prune(self, now: float) -> None:
        cutoff = now - self._window
        for bucket in self._buckets.values():
            # Keep only timestamps inside the window
            while bucket.timestamps and bucket.timestamps[0] <= cutoff:
                bucket.timestamps.pop(0)


# Module-level instances — created lazily from config in the router.
_user_limiter: RateLimiter | None = None
_ip_limiter: RateLimiter | None = None


def get_limiters() -> tuple[RateLimiter | None, RateLimiter | None]:
    """Return the (user, ip) limiters, initialised by :func:`init_limiters`."""
    return _user_limiter, _ip_limiter


def init_limiters(
    user_max: int,
    user_window: int,
    ip_max: int,
    ip_window: int,
) -> None:
    """Create the global limiters from configuration values."""
    global _user_limiter, _ip_limiter
    _user_limiter = RateLimiter(max_requests=user_max, window_seconds=user_window)
    _ip_limiter = RateLimiter(max_requests=ip_max, window_seconds=ip_window)


def reset_limiters() -> None:
    """Reset all buckets — for tests only."""
    global _user_limiter, _ip_limiter
    if _user_limiter is not None:
        _user_limiter.reset()
    if _ip_limiter is not None:
        _ip_limiter.reset()
