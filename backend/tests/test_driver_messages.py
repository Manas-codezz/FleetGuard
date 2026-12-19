import os
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient

from app.main import app

pytestmark = pytest.mark.skipif(
    os.environ.get("RUN_DATABASE_TESTS") != "1",
    reason="Requires a disposable, migrated PostgreSQL database",
)
MESSAGES = "/api/v1/driver-messages"


def register_driver(client: TestClient):
    email = f"text-{uuid4().hex}@example.com"
    password = "local-driver-text-test"
    account = client.post("/api/v1/auth/register", json={"email": email, "password": password})
    assert account.status_code == 201, account.text
    login = client.post("/api/v1/auth/login", data={"username": email, "password": password})
    assert login.status_code == 200, login.text
    return email, account.json()["id"], {"Authorization": f"Bearer {login.json()['access_token']}"}


def test_driver_text_receipts_and_persistent_history():
    with TestClient(app) as client:
        alice_email, alice_id, alice = register_driver(client)
        bob_email, bob_id, bob = register_driver(client)
        _, _, stranger = register_driver(client)

        def inbox(headers):
            response = client.get(f"{MESSAGES}/inbox", headers=headers)
            assert response.status_code == 200, response.text
            return response.json()

        def thread(headers, peer, **params):
            response = client.get(f"{MESSAGES}/conversations/{peer}", headers=headers, params=params)
            assert response.status_code == 200, response.text
            return response.json()

        def acknowledge(headers, state, message_id):
            result = client.post(f"{MESSAGES}/receipts", headers=headers, json={
                "state": state, "message_ids": [message_id],
            })
            assert result.status_code == 200, result.text
            return result.json()["updated"]

        payload = {
            "recipient_email": bob_email, "body": "  Loading bay is open.  ", "client_message_id": str(uuid4()),
        }
        assert client.get(f"{MESSAGES}/inbox").status_code == 401
        assert client.post(MESSAGES, headers=alice, json=payload | {"recipient_email": alice_email}).status_code == 422
        assert client.post(MESSAGES, headers=alice, json=payload | {"recipient_email": "missing@example.com"}).status_code == 404
        sent = client.post(MESSAGES, headers=alice, json=payload)
        assert sent.status_code == 201, sent.text
        saved = sent.json()["message"]
        assert sent.json()["peer"]["id"] == bob_id
        assert saved["sender_id"] == alice_id
        assert saved["body"] == "Loading bay is open."
        assert saved["delivered_at"] is None and saved["read_at"] is None
        assert client.post(MESSAGES, headers=alice, json=payload).json()["message"] == saved
        assert client.post(MESSAGES, headers=alice, json=payload | {"body": "Changed"}).status_code == 409
        assert thread(alice, bob_id)["messages"] == [saved]

        incoming = inbox(bob)
        assert incoming["unread_total"] == incoming["conversations"][0]["unread_count"] == 1
        assert incoming["pending_delivery_ids"] == [saved["id"]]
        assert inbox(alice)["unread_total"] == 0
        assert inbox(stranger)["conversations"] == []
        assert client.get(f"{MESSAGES}/conversations/{bob_id}", headers=stranger).status_code == 404
        assert acknowledge(stranger, "read", saved["id"]) == 0
        assert acknowledge(alice, "delivered", saved["id"]) == 0

        assert acknowledge(bob, "delivered", saved["id"]) == 1
        assert acknowledge(bob, "delivered", saved["id"]) == 0
        delivered, = thread(alice, bob_id)["messages"]
        assert delivered["delivered_at"] and delivered["read_at"] is None
        assert inbox(bob)["unread_total"] == 1
        assert inbox(bob)["pending_delivery_ids"] == []

        assert acknowledge(bob, "read", saved["id"]) == 1
        assert acknowledge(bob, "read", saved["id"]) == 0
        read, = thread(alice, bob_id)["messages"]
        assert read["delivered_at"] == delivered["delivered_at"]
        assert read["read_at"] >= read["delivered_at"]
        assert inbox(bob)["unread_total"] == 0

        reply = client.post(MESSAGES, headers=bob, json={
            "recipient_email": alice_email, "body": "Received, thank you.", "client_message_id": str(uuid4()),
        })
        assert reply.status_code == 201, reply.text
        reply_message = reply.json()["message"]
        assert inbox(alice)["unread_total"] == 1
        assert thread(bob, alice_id)["messages"] == [reply_message, read]
        assert thread(alice, bob_id, before=reply_message["id"])["messages"] == [read]
        assert acknowledge(alice, "read", reply_message["id"]) == 1
        assert inbox(alice)["unread_total"] == 0
        assert inbox(bob)["conversations"][0]["latest"]["delivered_at"]
        assert inbox(bob)["conversations"][0]["latest"]["read_at"]
