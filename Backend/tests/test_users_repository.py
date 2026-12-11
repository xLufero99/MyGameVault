from __future__ import annotations

import uuid

from app.users.models import User
from app.users.repository import UserRepository


class FakeSession:
    def __init__(self, users: list[User] | None = None) -> None:
        self.users = users or []
        self.added: list[User] = []

    def get(self, model: type[User], user_id: uuid.UUID) -> User | None:
        return next((user for user in self.users if user.id == user_id), None)

    def scalar(self, statement):
        value = statement.whereclause.right.value
        return next(
            (
                user
                for user in self.users
                if user.email == value or user.username == value
            ),
            None,
        )

    def add(self, user: User) -> None:
        self.added.append(user)
        self.users.append(user)

    def flush(self) -> None:
        return None


def test_repository_finds_user_by_email_and_username() -> None:
    user = User(email="ana@example.com", username="ana", password_hash="hash")
    repository = UserRepository(FakeSession([user]))

    assert repository.find_by_email("ana@example.com") is user
    assert repository.find_by_username("ana") is user
    assert repository.email_exists("ana@example.com")
    assert repository.username_exists("ana")


def test_repository_adds_user() -> None:
    session = FakeSession()
    user = User(email="luis@example.com", username="luis", password_hash="hash")

    result = UserRepository(session).add(user)

    assert result is user
    assert session.added == [user]
