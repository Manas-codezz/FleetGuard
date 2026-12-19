import os

import pytest
from fastapi.testclient import TestClient

from app.main import app
from test_camera_hazards import create_driver

pytestmark = pytest.mark.skipif(
    os.environ.get("RUN_DATABASE_TESTS") != "1", reason="Requires a disposable, migrated PostgreSQL database",
)


def test_owner_can_update_and_clear_account_details():
    with TestClient(app) as client:
        owner = create_driver(client)
        other = create_driver(client)
        url = "/api/v1/auth/me"
        original = client.get(url, headers=owner).json()
        assert original["organization"] is None and original["contact_phone"] is None
        assert client.patch(url, json={"organization": "Unauthenticated"}).status_code == 401
        assert client.patch(url, headers=owner, json={"role": "admin"}).status_code == 422
        assert client.patch(url, headers=owner, json={"contact_phone": "123"}).status_code == 422
        assert client.patch(url, headers=owner, json={"organization": "bad\0value"}).status_code == 422

        result = client.patch(url, headers=owner, json={
            "full_name": "  Avery Singh  ", "organization": "  North Yard  ", "contact_phone": "+91 55512 34567",
        })
        assert result.status_code == 200, result.text
        saved = client.get(url, headers=owner).json()
        assert (saved["full_name"], saved["organization"], saved["contact_phone"]) == (
            "Avery Singh", "North Yard", "+91 55512 34567",
        )
        assert saved["email"] == original["email"] and saved["role"] == original["role"]
        assert client.get(url, headers=other).json()["organization"] is None
        cleared = client.patch(url, headers=owner, json={"organization": None, "contact_phone": None})
        assert cleared.status_code == 200, cleared.text
        assert cleared.json()["organization"] is None and cleared.json()["contact_phone"] is None
        assert cleared.json()["full_name"] == "Avery Singh"


def test_workspace_preferences_follow_the_account():
    with TestClient(app) as client:
        owner = create_driver(client)
        other = create_driver(client)
        url = "/api/v1/auth/me/workspace-preferences"
        assert client.get(url).status_code == 401
        assert client.get(url, headers=owner).json() == {"theme": None, "language": None}
        assert client.patch(url, headers=owner, json={"theme": "neon"}).status_code == 422
        assert client.patch(url, headers=owner, json={"theme": "light", "language": "hi"}).json() == {
            "theme": "light", "language": "hi",
        }
        assert client.patch(url, headers=owner, json={"language": "en"}).json() == {"theme": "light", "language": "en"}
        assert client.get(url, headers=owner).json() == {"theme": "light", "language": "en"}
        assert client.get(url, headers=other).json() == {"theme": None, "language": None}
