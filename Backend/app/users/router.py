"""Rutas del módulo users."""

from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.core.db import get_db
from app.users.schemas import UserRead, UserRegister
from app.users.service import register_user

router = APIRouter(tags=["auth"])


@router.post("/register", response_model=UserRead, status_code=status.HTTP_201_CREATED)
def register(payload: UserRegister, session: Session = Depends(get_db)) -> UserRead:
    return register_user(session, payload.email, payload.username, payload.password)
