"""Punto de entrada de la API.

Primera entrega: únicamente GET /health. Los routers de los módulos
(users, games, lists, ratings, reviews) se montarán en entregas posteriores.
"""

from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.middleware.cors import CORSMiddleware

from app.core.config import settings
from app.games.router import admin_router
from app.games.router import router as games_router
from app.lists.router import router as lists_router
from app.ratings.router import router as ratings_router
from app.reviews.router import router as reviews_router
from app.users.router import profile_router
from app.users.router import router as users_router

app = FastAPI(title="MyGameVault API", version="0.1.0")


@app.exception_handler(HTTPException)
async def http_exception_handler(request: Request, exc: HTTPException) -> JSONResponse:
    detail = exc.detail if isinstance(exc.detail, str) else "La solicitud no es válida"
    return JSONResponse(
        status_code=exc.status_code,
        headers=exc.headers,
        content={"detail": detail, "code": f"HTTP_{exc.status_code}"},
    )


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(
    request: Request, exc: RequestValidationError
) -> JSONResponse:
    return JSONResponse(
        status_code=422,
        content={
            "detail": "Error de validación",
            "code": "VALIDATION_ERROR",
            "errors": exc.errors(),
        },
    )


@app.exception_handler(Exception)
async def unexpected_exception_handler(request: Request, exc: Exception) -> JSONResponse:
    return JSONResponse(
        status_code=500,
        content={"detail": "Error interno del servidor", "code": "INTERNAL_ERROR"},
    )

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
