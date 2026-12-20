"""Rutas del módulo users."""

import json
import uuid
from math import ceil
from urllib.request import Request as UrlRequest
from urllib.request import urlopen

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query, Request, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.db import get_db
from app.core.dependencies import get_optional_current_user, require_user
from app.core.rate_limit import check_rate_limit
from app.core.security import (
    create_password_reset_token,
    decode_password_reset_token,
    hash_password,
)
from app.games.models import Game
from app.lists.models import UserGameList
from app.reviews.models import Review
from app.users.models import User
from app.users.repository import UserRepository
from app.users.schemas import (
    PasswordResetConfirm,
    PasswordResetRequest,
    PublicLibraryCounts,
    PublicLibraryItem,
    PublicLibraryResponse,
    TokenResponse,
    UserLogin,
    UserProfileRead,
    UserProfileUpdate,
    UserRead,
    UserRegister,
    UserSearchRead,
    UserStats,
)
from app.users.service import (
    delete_user_account,
    get_user_stats,
    login_user,
    register_user,
    update_user_profile,
)

router = APIRouter(tags=["auth"])
profile_router = APIRouter(prefix="/users", tags=["users"])
USER_NOT_FOUND = "Usuario no encontrado"


@profile_router.get("/search")
def search_users(q: str = Query(default="", min_length=1, max_length=30), limit: int = Query(default=20, ge=1, le=50), session: Session = Depends(get_db)) -> list[UserSearchRead]:
    pattern = f"%{q.strip()}%"
    if not q.strip():
        return []
    users = session.scalars(select(User).where(User.deleted_at.is_(None), User.username.ilike(pattern)).order_by(User.username.asc()).limit(limit)).all()
    return [{"id": item.id, "username": item.username, "avatar_url": item.avatar_url} for item in users]


@router.post("/register", status_code=status.HTTP_201_CREATED)
def register(payload: UserRegister, session: Session = Depends(get_db)) -> TokenResponse:
    token, user = register_user(session, payload.email, payload.username, payload.password)
    return TokenResponse(
        access_token=token,
        expires_in=60 * settings.access_token_expire_minutes,
        user=user,
    )


@router.post("/login")
def login(payload: UserLogin, request: Request, session: Session = Depends(get_db)) -> TokenResponse:
    check_rate_limit(f"login-ip:{request.client.host if request.client else 'unknown'}",
                     f"login-id:{payload.identifier.strip().lower()}")
    token, user = login_user(session, payload.identifier, payload.password)
    return TokenResponse(
        access_token=token,
        expires_in=60 * settings.access_token_expire_minutes,
        user=user,
    )


def _send_reset_email(email: str, username: str, token: str) -> None:
    if not settings.brevo_api_key:
        return
    link = f"{settings.frontend_url.rstrip('/')}/forgot-password?token={token}"
    body = {"sender": {"name": settings.brevo_sender_name, "email": settings.brevo_sender_email},
            "to": [{"email": email, "name": username}],
            "subject": "Restablece tu contraseña de MyGameVault",
            "htmlContent": f"<p>Hola {username},</p><p>Restablece tu contraseña aquí: <a href=\"{link}\">Crear nueva contraseña</a></p><p>El enlace caduca en 30 minutos.</p>"}
    request = UrlRequest("https://api.brevo.com/v3/smtp/email", data=json.dumps(body).encode(),
                      headers={"api-key": settings.brevo_api_key, "Content-Type": "application/json"}, method="POST")
    with urlopen(request, timeout=10) as response:
        response.read()


@router.post("/forgot-password")
def forgot_password(payload: PasswordResetRequest, background_tasks: BackgroundTasks, session: Session = Depends(get_db)) -> dict[str, str]:
    check_rate_limit(f"reset-email:{payload.email.strip().lower()}")
    user = UserRepository(session).find_by_email(payload.email.strip().lower())
    if user is not None and user.deleted_at is None:
        token = create_password_reset_token(user_id=str(user.id), email=user.email)
        background_tasks.add_task(_send_reset_email, user.email, user.username, token)
    return {"message": "Si el correo está registrado, recibirás un enlace de recuperación."}


@router.post(
    "/reset-password",
    responses={400: {"description": "El enlace no es válido o ha caducado"}},
)
def reset_password(payload: PasswordResetConfirm, session: Session = Depends(get_db)) -> dict[str, str]:
    try:
        claims = decode_password_reset_token(payload.token)
        user = UserRepository(session).get(uuid.UUID(str(claims["sub"])))
    except Exception as exc:
        raise HTTPException(status_code=400, detail="El enlace no es válido o ha caducado") from exc
    if user is None or user.deleted_at is not None or user.email != claims.get("email"):
        raise HTTPException(status_code=400, detail="El enlace no es válido o ha caducado")
    user.password_hash = hash_password(payload.password)
    session.commit()
    return {"message": "Contraseña actualizada correctamente."}


def _external_game_id(game: Game) -> int | None:
    value = game.external_id
    return int(value) if value and value.isdigit() else None


def _get_reviewed_game_ids(session: Session, user_id: uuid.UUID, game_ids: list[uuid.UUID], can_view: bool) -> set[uuid.UUID]:
    if not game_ids or not can_view:
        return set()
    return set(session.scalars(select(Review.game_id).where(
        Review.user_id == user_id, Review.deleted_at.is_(None), Review.game_id.in_(game_ids)
    )).all())


def _build_library_counts(all_rows: list[UserGameList], reviewed_ids: set[uuid.UUID], user_id: uuid.UUID, can_view: bool, session: Session) -> dict[str, int]:
    counts = {
        "playing": 0, "completed": 0, "plan_to_play": 0, "pending": 0,
        "on_hold": 0, "dropped": 0, "favorites": 0, "reviewed": 0,
    }
    for row in all_rows:
        counts[row.status.value] += 1
        counts["favorites"] += int(row.favorite)
        counts["reviewed"] += int(row.game_id in reviewed_ids)
    if not can_view:
        counts["reviewed"] = int(session.scalar(select(func.count(Review.id)).where(
            Review.user_id == user_id, Review.deleted_at.is_(None)
        )) or 0)
    return counts


def _public_library_item(game_id: uuid.UUID, game: Game, status_value: str, favorite: bool, reviewed: bool) -> PublicLibraryItem:
    return PublicLibraryItem(
        game_id=game_id,
        external_id=_external_game_id(game),
        title=game.title,
        cover_url=game.cover_url,
        status=status_value,
        favorite=favorite,
        reviewed=reviewed,
    )


@router.get("/me", response_model=UserRead)
def current_user(user: User = Depends(require_user)) -> User:
    return user


@profile_router.get(
    "/{user_id}",
    responses={404: {"description": "Usuario no encontrado"}},
)
def get_profile(
    user_id: uuid.UUID,
    viewer: User | None = Depends(get_optional_current_user),
    session: Session = Depends(get_db),
) -> UserProfileRead:
    profile = UserRepository(session).get(user_id)
    if profile is None or profile.deleted_at is not None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=USER_NOT_FOUND)

    is_owner = viewer is not None and viewer.id == profile.id
    if is_owner:
        return UserProfileRead.model_validate(profile)

    # Nunca exponemos el email de otro usuario, ni siquiera en perfiles públicos.
    # El esquema público conserva solo los campos seguros para el frontend.
    if profile.profile_visibility.value == "public":
        return UserProfileRead(
            id=profile.id,
            username=profile.username,
            avatar_url=profile.avatar_url,
            bio=profile.bio,
            profile_visibility=profile.profile_visibility,
            reviewed_games_visibility=profile.reviewed_games_visibility,
            created_at=profile.created_at,
        )

    return UserProfileRead(
        id=profile.id,
        username=profile.username,
        avatar_url=profile.avatar_url,
        profile_visibility=profile.profile_visibility,
        reviewed_games_visibility=profile.reviewed_games_visibility,
        created_at=profile.created_at,
    )


@profile_router.get(
    "/{user_id}/stats",
    responses={404: {"description": "Usuario no encontrado"}, 403: {"description": "Perfil privado"}},
)
def profile_stats(
    user_id: uuid.UUID,
    viewer: User | None = Depends(get_optional_current_user),
    session: Session = Depends(get_db),
) -> UserStats:
    profile = UserRepository(session).get(user_id)
    if profile is None or profile.deleted_at is not None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=USER_NOT_FOUND)
    is_owner = viewer is not None and viewer.id == profile.id
    if profile.profile_visibility.value != "public" and not is_owner:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Perfil privado")
    return UserStats(**get_user_stats(session, user_id))


@profile_router.get(
    "/{user_id}/library",
    responses={404: {"description": "Usuario no encontrado"}, 403: {"description": "Perfil privado"}},
)
def public_library(
    user_id: uuid.UUID,
    page: int = Query(default=1, ge=1),
    size: int = Query(default=24, ge=1, le=100),
    viewer: User | None = Depends(get_optional_current_user),
    session: Session = Depends(get_db),
) -> PublicLibraryResponse:
    profile = UserRepository(session).get(user_id)
    if profile is None or profile.deleted_at is not None:
        raise HTTPException(status_code=404, detail=USER_NOT_FOUND)
    is_owner = viewer is not None and viewer.id == profile.id
    if profile.profile_visibility.value != "public" and not is_owner:
        raise HTTPException(status_code=403, detail="Perfil privado")
    can_view_reviewed = is_owner or profile.reviewed_games_visibility.value == "public"

    base = select(UserGameList).where(UserGameList.user_id == user_id)
    total = session.scalar(select(func.count()).select_from(base.subquery())) or 0
    rows = session.scalars(
        base.join(Game, UserGameList.game_id == Game.id)
        .order_by(UserGameList.updated_at.desc())
        .offset((page - 1) * size).limit(size)
    ).all()
    all_rows = session.scalars(base).all()
    game_ids = [row.game_id for row in all_rows]
    reviewed_ids = _get_reviewed_game_ids(session, user_id, game_ids, can_view_reviewed)
    counts = _build_library_counts(all_rows, reviewed_ids, user_id, can_view_reviewed, session)
    items = [_public_library_item(row.game_id, row.game, row.status.value, row.favorite, row.game_id in reviewed_ids) for row in rows]
    listed_game_ids = {item.game_id for item in items}
    review_rows = session.execute(select(Review, Game).join(Game, Game.id == Review.game_id).where(Review.user_id == user_id, Review.deleted_at.is_(None))).all() if can_view_reviewed else []
    review_only = [(review, game) for review, game in review_rows if review.game_id not in {row.game_id for row in all_rows}]
    counts["reviewed"] += len(review_only)
    total += len(review_only)
    for review, game in review_rows:
        if review.game_id in listed_game_ids:
            continue
        items.append(_public_library_item(review.game_id, game, "reviewed", False, True))
    return PublicLibraryResponse(items=items, total=total, page=page, size=size, pages=ceil(total / size) if total else 0, counts=PublicLibraryCounts(**counts), reviewed_private=not can_view_reviewed)


@profile_router.patch("/me", response_model=UserRead)
def update_profile(
    payload: UserProfileUpdate,
    user: User = Depends(require_user),
    session: Session = Depends(get_db),
) -> User:
    return update_user_profile(
        session,
        user,
        avatar_url=payload.avatar_url if "avatar_url" in payload.model_fields_set else user.avatar_url,
        bio=payload.bio if "bio" in payload.model_fields_set else user.bio,
        profile_visibility=(
            payload.profile_visibility
            if "profile_visibility" in payload.model_fields_set
            else user.profile_visibility
        ),
        reviewed_games_visibility=(payload.reviewed_games_visibility if "reviewed_games_visibility" in payload.model_fields_set else user.reviewed_games_visibility),
    )


@profile_router.delete("/me", status_code=status.HTTP_204_NO_CONTENT)
def delete_account(
    user: User = Depends(require_user),
    session: Session = Depends(get_db),
) -> None:
    delete_user_account(session, user)
