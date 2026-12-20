import os
from secrets import token_hex
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError

from app.core.config import Settings
from app.main import app


def test_hosted_simulation_requires_opt_in_and_a_deployment_secret():
    with pytest.raises(ValidationError, match="SECRET_KEY must be changed"):
        Settings(ENVIRONMENT="production", SECRET_KEY="dev-secret-key-change-in-production")

    options = {"ENVIRONMENT": "production", "SECRET_KEY": token_hex(32), "SIMULATION_ENABLED": True}
    assert not Settings(**options, ALLOW_HOSTED_SIMULATION=False).simulation_available
    assert Settings(**options, ALLOW_HOSTED_SIMULATION=True).simulation_available
    assert not Settings(**(options | {"SIMULATION_ENABLED": False}), ALLOW_HOSTED_SIMULATION=True).simulation_available


@pytest.mark.skipif(os.getenv("RUN_DATABASE_TESTS") != "1", reason="Requires migrated PostgreSQL")
def test_login_refresh_and_logout_apply_to_the_intended_session():
    username = f"hosted-{uuid4().hex}@example.com"
    password = "local-hosted-regression-test"
    with TestClient(app) as client:
        registration = client.post("/api/v1/auth/register", json={"email": username, "password": password})
        assert registration.status_code == 201, registration.text

        def login():
            result = client.post("/api/v1/auth/login", data={"username": username, "password": password})
            assert result.status_code == 200, result.text
            return result.json()

        def authorizes(token):
            return {"Authorization": f"Bearer {token}"}

        first = login()
        other = login()
        assert first["access_token"] != other["access_token"]
        refresh = client.post("/api/v1/auth/refresh", json={"refresh_token": first["refresh_token"]})
        assert refresh.status_code == 200, refresh.text
        first_headers = authorizes(first["access_token"])
        assert client.post("/api/v1/auth/logout", headers=first_headers).status_code == 200
        assert client.get("/api/v1/auth/me", headers=first_headers).status_code == 401
        assert client.get("/api/v1/auth/me", headers=authorizes(other["access_token"])).status_code == 200
