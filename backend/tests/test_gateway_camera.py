import os
from datetime import datetime, timedelta, timezone
from time import sleep
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient

from app.api.v1.routes import gateway_camera
from app.main import app
from app.services import gateway_camera as camera_service
from test_camera_hazards import create_driver, start_vehicle

pytestmark = [
    pytest.mark.skipif(os.environ.get("RUN_DATABASE_TESTS") != "1", reason="Requires migrated PostgreSQL"),
    pytest.mark.skipif(not os.environ.get("CAMERA_SAMPLE_VIDEO"), reason="Requires a sample video and local YOLO weights"),
]


def test_enrolled_camera_saves_and_recovers_live_feed(monkeypatch):
    import cv2

    clip = cv2.VideoCapture(os.environ["CAMERA_SAMPLE_VIDEO"])
    try:
        ok, frame = clip.read()
        assert ok
        ok, encoded = cv2.imencode(".jpg", frame)
        assert ok
        jpeg = encoded.tobytes()
    finally:
        clip.release()

    with TestClient(app) as client:
        owner = create_driver(client)
        stranger = create_driver(client)
        vehicle = start_vehicle(client, owner)

        def device(kind, **attributes):
            result = client.post("/api/v1/devices", headers=owner, json={
                "device_id": f"camera-test-{uuid4().hex}", "device_type": kind, **attributes,
            })
            assert result.status_code == 201, result.text
            return result.json()["id"]

        gateway_id = device("gateway")
        radio_id = device("simulated", vehicle_id=vehicle["vehicle_id"])
        camera_id = device("esp32_cam", vehicle_id=vehicle["vehicle_id"], configuration={"simulated_camera": True})
        mac = "021234567890"
        radio_mac = "021234567891"
        key = client.put(f"/api/v1/gateway/{gateway_id}/credentials", headers=owner, json={
            "nodes": {mac: camera_id, radio_mac: radio_id},
        })
        assert key.status_code == 200, key.text
        publisher = {"Authorization": f"Bearer {key.json()['token']}", "Content-Type": "image/jpeg"}
        feeds = "/api/v1/gateway/camera/feeds"
        upload = "/api/v1/gateway/camera/frames"
        assert client.get(feeds, headers=owner).json()[0]["status"] == "waiting"
        assert client.get(feeds, headers=stranger).json() == []

        payload = {"mac": mac, "capture_id": str(uuid4()), "captured_at": datetime.now(timezone.utc).isoformat()}
        assert client.post(upload, params=payload, content=jpeg).status_code == 401
        assert client.post(upload, headers=publisher, params=payload | {"mac": "000000000000"}, content=jpeg).status_code == 404
        assert client.post(upload, headers=publisher, params=payload | {"mac": radio_mac}, content=jpeg).status_code == 409
        assert client.post(upload, headers=publisher, params=payload, content=b"x" * (512 * 1024 + 1)).status_code == 413
        assert client.post(upload, headers=publisher, params=payload, content=b"invalid image").status_code == 422
        uploaded = client.post(upload, headers=publisher, params=payload, content=jpeg)
        assert uploaded.status_code == 201, uploaded.text
        assert client.post(upload, headers=publisher, params=payload, content=jpeg).json()["duplicate"]
        assert client.post(upload, headers=publisher, params=payload, content=jpeg + b"x").status_code == 409

        live, = client.get(feeds, headers=owner).json()
        assert live["status"] == "live"
        assert live["analysis_status"] == "ready"
        assert live["source"] == "simulated"
        assert live["capture_id"] == payload["capture_id"]
        assert live["vehicle_id"] == vehicle["vehicle_id"]
        preview = f"{feeds}/{camera_id}/frame"
        frame_id = {"capture_id": live["capture_id"]}
        assert client.get(preview, headers=stranger, params=frame_id).status_code == 404
        frame_response = client.get(preview, headers=owner, params=frame_id)
        assert frame_response.content == jpeg
        assert frame_response.headers["content-type"] == "image/jpeg"
        assert "no-store" in frame_response.headers["cache-control"]

        detections = client.get("/api/v1/ai/detections", headers=owner, params={"camera_id": camera_id}).json()["data"]
        saved, = detections
        assert saved["id"] == live["last_detection_id"]
        assert saved["vehicle_id"] == vehicle["vehicle_id"]
        assert saved["location"] == vehicle["location"]
        hazards = client.get("/api/v1/hazards", headers=owner, params={"vehicle_id": vehicle["vehicle_id"], "open_only": True})
        pins = hazards.json()["data"]
        assert pins and all(pin["location"] == vehicle["location"] and pin["ai_detection_id"] == saved["id"] for pin in pins)

        with monkeypatch.context() as disconnect:
            disconnect.setattr(gateway_camera, "FEED_TIMEOUT", timedelta(0))
            assert client.get(feeds, headers=owner).json()[0]["status"] == "offline"
        # Sample the same obstacle again after the preview rate limit clears.
        monkeypatch.setattr(camera_service, "ANALYSIS_INTERVAL", timedelta(0))
        sleep(0.55)
        resumed = payload | {"capture_id": str(uuid4()), "captured_at": datetime.now(timezone.utc).isoformat()}
        reconnect = client.post(upload, headers=publisher, params=resumed, content=jpeg)
        assert reconnect.status_code == 201, reconnect.text
        assert client.get(feeds, headers=owner).json()[0]["capture_id"] == resumed["capture_id"]
        assert client.get(feeds, headers=owner).json()[0]["status"] == "live"
        assert client.get(feeds, headers=owner).json()[0]["last_detection_id"] != saved["id"]
        assert len(client.get("/api/v1/hazards", headers=owner, params={
            "vehicle_id": vehicle["vehicle_id"], "open_only": True,
        }).json()["data"]) == len(pins)
        assert client.get(preview, headers=owner, params=frame_id).status_code == 404
        assert client.post(upload, headers=publisher, params=payload, content=jpeg).status_code == 409
        assert client.patch(f"/api/v1/devices/{camera_id}", headers=owner, json={"vehicle_id": None}).status_code == 200
        assert client.get(feeds, headers=owner).json() == []
        assert client.post("/api/v1/simulation/stop", headers=owner).status_code == 200
