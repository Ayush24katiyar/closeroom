"""In-memory sliding-window rate limiting (per-process, no external deps).

Client IPs come from the socket peer. X-Forwarded-For is only consulted when the
peer is listed in settings.trusted_proxy_ips (configured proxies only, never "*").
"""

from collections import deque
from ipaddress import IPv4Network, IPv6Network, ip_address, ip_network
from threading import Lock
from time import monotonic

from app.core.config import settings
from app.core.errors import AppError
from fastapi import Request

IPNetwork = IPv4Network | IPv6Network


def _trusted_networks() -> list[IPNetwork]:
    networks: list[IPNetwork] = []
    for raw in settings.trusted_proxy_ips.split(","):
        entry = raw.strip()
        if not entry or entry == "*":
            continue
        try:
            networks.append(ip_network(entry, strict=False))
        except ValueError:
            continue
    return networks


def _parse_ip(value: str):
    try:
        return ip_address(value)
    except ValueError:
        return None


def _strip_port(raw: str) -> str:
    value = raw.strip()
    if value.startswith("["):
        end = value.find("]")
        if end == -1:
            return ""
        return value[1:end]
    if value.count(":") == 1:
        host, _port = value.split(":", 1)
        return host
    return value


def client_ip(request: Request) -> str:
    """Return the client IP, honoring X-Forwarded-For only from trusted proxies."""
    peer = request.client.host if request.client else "unknown"
    trusted = _trusted_networks()
    peer_ip = _parse_ip(peer)
    if peer_ip is None or not any(peer_ip in network for network in trusted):
        return peer

    forwarded = request.headers.get("x-forwarded-for", "")
    for raw in reversed(forwarded.split(",")):
        candidate = _parse_ip(_strip_port(raw))
        if candidate is None:
            continue
        if any(candidate in network for network in trusted):
            continue
        return str(candidate)
    return peer


class SlidingWindowLimiter:
    def __init__(self, max_keys: int = 10_000) -> None:
        self._hits: dict[str, deque[float]] = {}
        self._windows: dict[str, float] = {}
        self._max_keys = max(1, int(max_keys))
        self._lock = Lock()

    def _evict_for_new_key(self, now: float) -> None:
        """Bound memory before inserting a brand-new key (caller holds the lock)."""
        if len(self._hits) < self._max_keys:
            return
        # First drop keys whose hits have all expired under their own window.
        for key in list(self._hits):
            hits = self._hits[key]
            window = self._windows.get(key, 0.0)
            if not hits or hits[-1] <= now - window:
                del self._hits[key]
                self._windows.pop(key, None)
        # Still at the cap: evict oldest-inserted keys (dict order).
        while len(self._hits) >= self._max_keys:
            oldest = next(iter(self._hits))
            del self._hits[oldest]
            self._windows.pop(oldest, None)

    def hit(self, key: str, limit: int, window_seconds: float) -> None:
        now = monotonic()
        cutoff = now - window_seconds
        with self._lock:
            hits = self._hits.get(key)
            if hits is None:
                self._evict_for_new_key(now)
                hits = deque()
                self._hits[key] = hits
            self._windows[key] = window_seconds
            while hits and hits[0] <= cutoff:
                hits.popleft()
            if len(hits) >= limit:
                raise AppError(
                    "Too many attempts. Please try again later.",
                    status_code=429,
                    code="rate_limited",
                )
            hits.append(now)

    def clear(self, key: str) -> None:
        with self._lock:
            self._hits.pop(key, None)
            self._windows.pop(key, None)

    def reset(self) -> None:
        with self._lock:
            self._hits.clear()
            self._windows.clear()


limiter = SlidingWindowLimiter()


def reset_rate_limits() -> None:
    limiter.reset()


def enforce_rate_limit(key: str, limit: int, window_seconds: float) -> None:
    if not settings.rate_limit_enabled:
        return
    limiter.hit(key, limit, window_seconds)
