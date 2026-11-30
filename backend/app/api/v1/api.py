from fastapi import APIRouter
from app.api.v1.endpoints import languages, voice, voice_stream, rooms

api_router = APIRouter()

api_router.include_router(
    languages.router,
    prefix="/languages",
    tags=["Languages"]
)

api_router.include_router(
    voice.router,
    prefix="/voice",
    tags=["Voice"]
)

api_router.include_router(
    voice_stream.router,
    prefix="/voice",
    tags=["Voice - WebSocket"]
)

api_router.include_router(
    rooms.router,
    prefix="/rooms",
    tags=["Rooms"]
)
