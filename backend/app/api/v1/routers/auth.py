"""PHASE 2 PLACEHOLDER — owned by feature builder A (Auth & firm).

Replace with the auth endpoints described in docs/API_CONTRACT.md:
POST /auth/register, POST /auth/login, POST /auth/logout, GET /auth/me.
"""

from fastapi import APIRouter

router = APIRouter(prefix="/auth", tags=["auth"])
