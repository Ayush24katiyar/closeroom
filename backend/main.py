"""Convenience entrypoint so `uv run fastapi dev` (run from backend/) finds the app."""

from app.main import app

__all__ = ["app"]
