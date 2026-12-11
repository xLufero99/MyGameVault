"""Punto de entrada de la API.

Primera entrega: únicamente GET /health. Los routers de los módulos
(users, games, lists, ratings, reviews) se montarán en entregas posteriores.
"""

from fastapi import FastAPI
from starlette.middleware.cors import CORSMiddleware

from app.core.config import settings
from app.users.router import profile_router, router as users_router
from app.games.router import admin_router, router as games_router
from app.lists.router import router as lists_router
from app.ratings.router import router as ratings_router
from app.reviews.router import router as reviews_router

app = FastAPI(title="MyGameVault API", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[origin.strip() for origin in settings.allowed_origins.split(",")],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(users_router, prefix="/api/auth")
app.include_router(profile_router, prefix="/api")
app.include_router(games_router, prefix="/api")
app.include_router(admin_router, prefix="/api")
app.include_router(lists_router, prefix="/api")
app.include_router(ratings_router, prefix="/api")
app.include_router(reviews_router, prefix="/api")


"""Ruta de salud de la API."""

@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "TODO CORRECTO"}
