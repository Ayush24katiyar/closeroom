"""Sliding-window limiter memory bounding and per-key behavior."""

import pytest

from app.core.errors import AppError
from app.core.rate_limit import SlidingWindowLimiter


def test_limiter_caps_key_count():
    limiter = SlidingWindowLimiter(max_keys=3)
    for i in range(5):
        limiter.hit(f"key-{i}", limit=2, window_seconds=60)
    assert len(limiter._hits) <= 3


def test_evicted_key_starts_a_fresh_window():
    limiter = SlidingWindowLimiter(max_keys=3)
    limiter.hit("key-0", limit=2, window_seconds=60)
    limiter.hit("key-0", limit=2, window_seconds=60)
    for i in range(1, 4):
        limiter.hit(f"key-{i}", limit=2, window_seconds=60)
    assert "key-0" not in limiter._hits

    # The evicted key's old two hits are gone, so it gets two fresh attempts.
    limiter.hit("key-0", limit=2, window_seconds=60)
    limiter.hit("key-0", limit=2, window_seconds=60)
    with pytest.raises(AppError) as exc_info:
        limiter.hit("key-0", limit=2, window_seconds=60)
    assert exc_info.value.status_code == 429
    assert exc_info.value.code == "rate_limited"


def test_single_key_limit_raises_429():
    limiter = SlidingWindowLimiter()
    limiter.hit("login:ip:1.2.3.4", limit=2, window_seconds=60)
    limiter.hit("login:ip:1.2.3.4", limit=2, window_seconds=60)
    with pytest.raises(AppError) as exc_info:
        limiter.hit("login:ip:1.2.3.4", limit=2, window_seconds=60)
    assert exc_info.value.status_code == 429
    assert exc_info.value.code == "rate_limited"


def test_expired_keys_are_evicted_before_live_keys(monkeypatch):
    clock = [1000.0]
    monkeypatch.setattr("app.core.rate_limit.monotonic", lambda: clock[0])
    limiter = SlidingWindowLimiter(max_keys=2)
    limiter.hit("expired", limit=5, window_seconds=10)
    clock[0] += 20
    limiter.hit("live", limit=5, window_seconds=60)
    limiter.hit("new", limit=5, window_seconds=60)
    assert "expired" not in limiter._hits
    assert "live" in limiter._hits
    assert "new" in limiter._hits
