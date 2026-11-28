from fastapi import APIRouter
from app.api.v1.endpoints import languages

api_router = APIRouter()

api_router.include_router(
    languages.router,
    prefix="/languages",
    tags=["Languages"]
)