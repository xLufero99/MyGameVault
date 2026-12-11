from fastapi.testclient import TestClient

from app.main import app


client = TestClient(app)


def test_validation_errors_have_consistent_shape() -> None:
    response = client.post(
        "/api/auth/register",
        json={"email": "not-an-email", "username": "a", "password": "short"},
    )

    assert response.status_code == 422
    body = response.json()
    assert body["code"] == "VALIDATION_ERROR"
    assert body["detail"] == "Error de validación"
    assert body["errors"]


def test_protected_route_returns_consistent_auth_error() -> None:
    response = client.get("/api/auth/me")

    assert response.status_code == 401
    assert response.json() == {
        "detail": "Not authenticated",
        "code": "HTTP_401",
    }
