import os
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path
from types import SimpleNamespace
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.core.config import settings
from app.api.v1.routes import simulation
from app.engines import risk_engine, speed_engine
from app.integrations.weather import WeatherCondition, WeatherSnapshot


pytestmark = pytest.mark.skipif(
    os.environ.get("RUN_DATABASE_TESTS") != "1",
    reason="Requires a disposable, migrated PostgreSQL database",
)


def create_driver(client: TestClient) -> dict[str, str]:
    email = f"camera-{uuid4().hex}@example.com"
    password = "local-camera-test-password"
    account = client.post("/api/v1/auth/register", json={"email": email, "password": password})
    assert account.status_code == 201, account.text
    login = client.post("/api/v1/auth/login", data={"username": email, "password": password})
    assert login.status_code == 200, login.text
    return {"Authorization": f"Bearer {login.json()['access_token']}"}


def start_vehicle(client: TestClient, headers: dict[str, str]) -> dict:
    start = client.post("/api/v1/simulation/start", json={"vehicle_count": 1}, headers=headers)
    assert start.status_code == 200, start.text
    snapshot = client.get("/api/v1/simulation/snapshot", headers=headers)
    vehicle, = snapshot.json()
    return vehicle


def test_detection_uses_matching_telemetry_and_leaves_unlocated_frames_unmapped():
    with TestClient(app) as client:
        driver = create_driver(client)
        vehicle = start_vehicle(client, driver)
        payload = {
            "detection_id": f"test-{uuid4().hex}",
            "vehicle_id": vehicle["vehicle_id"],
            "camera_id": str(uuid4()),
            "timestamp": vehicle["timestamp"],
            "model_version": "contract-test",
            "processing_time_ms": 1,
            "detections": [{
                "class_id": 0,
                "class_name": "person",
                "confidence": 0.9,
                "bounding_box": {"x": 0.1, "y": 0.2, "width": 0.2, "height": 0.4},
                "hazard_type": "pedestrian",
                "hazard_severity": "high",
            }],
        }
        for field in ("detection_id", "model_version"):
            invalid = client.post("/api/v1/ai/detections", headers=driver, json=payload | {field: "x" * 51})
            assert invalid.status_code == 422, invalid.text
        detected = client.post("/api/v1/ai/detections", headers=driver, json=payload)
        assert detected.status_code == 201, detected.text
        assert detected.json()["location"] == vehicle["location"]
        duplicate = client.post("/api/v1/ai/detections", headers=driver, json=payload)
        assert duplicate.status_code == 409

        payload.update(detection_id=f"test-{uuid4().hex}", timestamp="2000-01-01T00:00:00Z")
        old = client.post("/api/v1/ai/detections", headers=driver, json=payload)
        assert old.status_code == 201, old.text
        assert old.json()["location"] is None

        hazards = client.get("/api/v1/hazards", headers=driver, params={
            "open_only": True, "vehicle_id": vehicle["vehicle_id"],
        })
        assert hazards.status_code == 200, hazards.text
        hazard, = hazards.json()["data"]
        assert hazard["ai_detection_id"] == detected.json()["id"]
        assert hazard["location"] == vehicle["location"]
        assert hazard["metadata"]["bounding_box"] == payload["detections"][0]["bounding_box"] | {"normalized": True}
        assert client.post("/api/v1/simulation/stop", headers=driver).status_code == 200


@pytest.mark.skipif(not os.getenv("CAMERA_SAMPLE_VIDEO"), reason="Set CAMERA_SAMPLE_VIDEO and YOLO_MODEL_PATH for real inference")
def test_two_vehicle_simulation_from_telemetry_to_video_v2v_and_risk(monkeypatch):
    sample = Path(os.environ["CAMERA_SAMPLE_VIDEO"])

    async def clear_weather(lat, lon):
        return WeatherSnapshot(
            condition=WeatherCondition.CLEAR, temperature_c=22, humidity_percent=50,
            wind_speed_kph=0, wind_direction_degrees=0, visibility_meters=10_000,
            precipitation_mm=0, cloud_cover_percent=0, weather_code=800, description="clear",
            timestamp=datetime.now(timezone.utc), location={"lat": lat, "lon": lon},
        )

    # Keep advisories comparable across the unique route used by each test run.
    monkeypatch.setattr(speed_engine, "get_weather_for_location", clear_weather)
    # Give this run its own location so open hazards from earlier demos cannot affect the score.
    longitude = -110 - (uuid4().int % 20_000_000) / 1_000_000
    latitude = 48 + (uuid4().int % 10_000_000) / 1_000_000
    monkeypatch.setattr(simulation, "DEMO_ROADS", ())
    monkeypatch.setattr(simulation, "FALLBACK_ROUTE", [
        {"lat": latitude, "lng": longitude}, {"lat": latitude + 0.02, "lng": longitude},
        {"lat": latitude + 0.04, "lng": longitude},
    ])
    with TestClient(app) as client, sample.open("rb") as video:
        driver = create_driver(client)
        other_driver = create_driver(client)

        def request(method, path, **kwargs):
            response = client.request(method, f"/api/v1{path}", headers=driver, **kwargs)
            assert response.is_success, f"{method} {path}: {response.text}"
            return response.json()

        def configure_pair(speed):
            request("PATCH", "/simulation/config", json={"speed_range_kph": [speed, speed]})
            return request("POST", "/simulation/start", json={"scenario": "v2v_pair", "reset": True})

        def assessments():
            return {row["vehicle_id"]: row for row in request("GET", "/risk/simulation")}

        configure_pair(10)
        baseline, receiver = request("GET", "/simulation/snapshot")
        sender_id, receiver_id = baseline["vehicle_id"], receiver["vehicle_id"]
        assert (baseline["label"], receiver["label"]) == ("SIM-001", "SIM-002")
        assert assessments()[receiver_id]["risk_score"] == 0
        for vehicle in (baseline, receiver):
            request("POST", "/devices", json={
                "device_id": f"journey-{uuid4().hex}", "device_type": "simulated",
                "vehicle_id": vehicle["vehicle_id"],
            })

        speeding = baseline["advisory"]["recommended_speed_kph"] + 20
        configure_pair(speeding)
        request("POST", "/simulation/tick")
        car, peer = request("GET", "/simulation/snapshot")
        assert [car["vehicle_id"], peer["vehicle_id"]] == [sender_id, receiver_id]
        assert car["location"] != baseline["location"]
        for vehicle in (car, peer):
            vehicle_id = vehicle["vehicle_id"]
            reading = request("GET", f"/telemetry/vehicle/{vehicle_id}/latest")
            assert reading["source"] == "simulated"
            assert reading["timestamp"] == vehicle["advisory"]["created_at"]
            assert reading["speed_kph"] == speeding
            violations = request("GET", f"/speed/vehicle/{vehicle_id}/violations", params={"source": "simulated"})
            assert violations[0]["id"] == vehicle["advisory"]["id"]
            assert violations[0]["current_speed_kph"] > violations[0]["recommended_speed_kph"]
        devices = request("GET", "/devices", params={"status": "online"})["data"]
        assert {device["vehicle_id"] for device in devices if device["last_heartbeat_at"]} == {sender_id, receiver_id}
        speed_score = assessments()[receiver_id]["risk_score"]
        assert speed_score > 0

        longitude, latitude = car["location"]["coordinates"]
        response = client.post(
            "/api/v1/ai/video",
            headers=driver,
            data={"vehicle_id": sender_id, "latitude": str(latitude), "longitude": str(longitude)},
            files={"video": (sample.name, video, "application/octet-stream")},
        )
        assert response.status_code == 201, response.text
        result = response.json()
        assert 1 <= result["frames_analyzed"] <= 20
        detections = {record["id"]: record for record in result["detections"]}
        assert detections
        assert result["hazards"]
        assert len(result["hazards"]) == len({hazard["type"] for hazard in result["hazards"]})
        hazard = max(result["hazards"], key=lambda row: risk_engine.HAZARD_SCORES[row["severity"]])
        assert hazard["ai_detection_id"] in detections
        assert hazard["metadata"]["source"] == "simulated"
        location = car["location"]
        assert hazard["location"] == location

        detection_url = f"/api/v1/ai/detections/{hazard['ai_detection_id']}"
        assert client.get(detection_url, headers=driver).json()["location"] == location
        assert client.get(detection_url, headers=other_driver).status_code == 404

        hazard_url = f"/api/v1/hazards/{hazard['id']}"
        params = {"open_only": True, "vehicle_id": sender_id}
        assert client.get("/api/v1/hazards", params=params).status_code == 401
        assert hazard["id"] in {row["id"] for row in client.get("/api/v1/hazards", headers=driver, params=params).json()["data"]}
        assert client.post(f"{hazard_url}/resolve", headers=other_driver).status_code == 403
        # Inference time can vary. Refresh telemetry before testing the V2V freshness gate.
        request("POST", "/simulation/tick")
        before_delivery = assessments()
        assert before_delivery[receiver_id]["risk_score"] > speed_score
        assert hazard["id"] in {row["id"] for row in before_delivery[receiver_id]["nearby_camera_hazards"]}
        assert before_delivery[receiver_id]["nearby_v2v_hazards"] == []
        share = {"sender_vehicle_id": sender_id, "hazard_id": hazard["id"]}
        assert request("POST", "/v2v/broadcast", json=share) == {"sent": 1, "already_delivered": 0}
        assert request("POST", "/v2v/broadcast", json=share) == {"sent": 0, "already_delivered": 1}
        inbox = {"vehicle_id": receiver_id, "direction": "received", "active_only": True}
        message, = request("GET", "/v2v/messages", params=inbox)["data"]
        assert message["hazard_event_id"] == hazard["id"]
        assert client.get(f"/api/v1/v2v/messages/{message['id']}", headers=other_driver).status_code == 404
        after_delivery = assessments()
        assert after_delivery[sender_id]["risk_score"] == before_delivery[sender_id]["risk_score"]
        assert after_delivery[sender_id]["nearby_v2v_hazards"] == []
        assert after_delivery[receiver_id]["risk_score"] > before_delivery[receiver_id]["risk_score"]
        delivered_hazard, = after_delivery[receiver_id]["nearby_v2v_hazards"]
        assert delivered_hazard["message_id"] == message["id"]
        alert_path = f"/risk/vehicle/{receiver_id}/history"
        alerts = request("GET", alert_path, params={"alerts_only": True})
        assert {row["alert"]["kind"] for row in alerts} == {"speeding", "camera_hazard", "v2v_hazard"}
        v2v_alert, = [row["alert"] for row in alerts if row["alert"]["kind"] == "v2v_hazard"]
        assert v2v_alert["v2v_message_id"] == message["id"]
        assert v2v_alert["hazard_id"] == hazard["id"]
        ack = client.post(f"{hazard_url}/acknowledge", headers=driver)
        assert ack.status_code == 200, ack.text
        assert ack.json()["status"] == "acknowledged"
        assert assessments()[receiver_id]["risk_score"] == after_delivery[receiver_id]["risk_score"]
        assert hazard["id"] in {row["id"] for row in client.get("/api/v1/hazards", headers=driver, params=params).json()["data"]}
        resolved = client.post(f"{hazard_url}/resolve", headers=driver)
        assert resolved.status_code == 200, resolved.text
        assert client.get(hazard_url, headers=driver).json()["status"] == "resolved"
        assert hazard["id"] not in {row["id"] for row in client.get("/api/v1/hazards", headers=driver, params=params).json()["data"]}
        assert client.post(f"{hazard_url}/acknowledge", headers=driver).status_code == 409
        assert client.post(f"{hazard_url}/resolve", headers=driver).status_code == 200
        assert request("GET", "/v2v/messages", params=inbox)["data"] == []
        assert assessments()[receiver_id]["nearby_v2v_hazards"] == []
        for other_hazard in result["hazards"]:
            if other_hazard["id"] != hazard["id"]:
                request("POST", f"/hazards/{other_hazard['id']}/resolve")
        assert assessments()[receiver_id]["nearby_camera_hazards"] == []
        configure_pair(10)
        assert assessments()[receiver_id]["risk_score"] < speed_score
        request("POST", "/simulation/stop")

        # Reopen the same account's feeds after stopping playback.
        saved, = request("GET", "/v2v/messages", params=inbox | {"active_only": False})["data"]
        assert saved["id"] == message["id"] and not saved["is_active"]
        assert request("GET", alert_path, params={"alerts_only": True}) == alerts


def test_video_upload_saves_each_detection_frame_and_one_hazard_per_category(monkeypatch, tmp_path):
    weights = tmp_path / "test-model.pt"
    weights.touch()
    monkeypatch.setattr(settings, "YOLO_MODEL_PATH", str(weights))
    person = SimpleNamespace(
        hazard_type=SimpleNamespace(value="pedestrian"),
        severity=SimpleNamespace(value="high"),
        confidence=0.9,
        estimated_distance_m=10,
        metadata={"class_id": 0, "class_name": "person", "bbox_normalized": (0.1, 0.2, 0.2, 0.4)},
    )
    timestamp = datetime.now(timezone.utc).timestamp()
    frames = [
        SimpleNamespace(timestamp=timestamp + index, processing_time_ms=1, objects=[person])
        for index in range(2)
    ]
    monkeypatch.setitem(sys.modules, "ai_engine.detection.video_scan", SimpleNamespace(scan_video=lambda *_: frames))

    with TestClient(app) as client:
        driver = create_driver(client)
        vehicle = start_vehicle(client, driver)
        form = {"vehicle_id": vehicle["vehicle_id"], "latitude": "37.78", "longitude": "-122.41"}
        invalid = client.post("/api/v1/ai/video", headers=driver, data=form, files={"video": ("sample.avi", b"not AVI")})
        assert invalid.status_code == 415
        upload = client.post(
            "/api/v1/ai/video", headers=driver, data=form,
            files={"video": ("sample.avi", b"RIFF\x04\x00\x00\x00AVI ")},
        )
        assert upload.status_code == 201, upload.text
        result = upload.json()
        assert result["frames_analyzed"] == len(result["detections"]) == 2
        hazard, = result["hazards"]
        assert hazard["ai_detection_id"] == result["detections"][0]["id"]
        assert client.get(f"/api/v1/hazards/{hazard['id']}", headers=driver).json() == hazard
        assert client.post("/api/v1/simulation/stop", headers=driver).status_code == 200


def test_simulation_risk_changes_with_speed_violations_and_camera_hazard(monkeypatch):
    # A separate route keeps hazards from other demo drives outside the scoring radius.
    monkeypatch.setattr(simulation, "DEMO_ROADS", ())
    monkeypatch.setattr(simulation, "FALLBACK_ROUTE", [
        {"lat": 47.610, "lng": -122.330}, {"lat": 47.612, "lng": -122.330},
        {"lat": 47.614, "lng": -122.330},
    ])
    risk_url = "/api/v1/risk/simulation"
    with TestClient(app) as client:
        driver = create_driver(client)
        other = create_driver(client)
        assert client.get(risk_url).status_code == 401
        assert client.get(risk_url, headers=driver).json() == []

        def configure_speed(speed):
            response = client.patch("/api/v1/simulation/config", headers=driver, json={
                "speed_range_kph": [speed, speed],
            })
            assert response.status_code == 200, response.text

        def read_risk():
            response = client.get(risk_url, headers=driver)
            assert response.status_code == 200, response.text
            assessment, = response.json()
            return assessment

        configure_speed(10)
        car = start_vehicle(client, driver)
        history_url = f"/api/v1/risk/vehicle/{car['vehicle_id']}/history"
        assert client.get(history_url).status_code == 401
        assert client.get(history_url, headers=other).status_code == 404

        def history(alerts_only=False):
            response = client.get(history_url, headers=driver, params={"alerts_only": alerts_only})
            assert response.status_code == 200, response.text
            return response.json()

        baseline = read_risk()
        assert baseline["risk_score"] == 0
        assert [row["risk_score"] for row in history()] == [0]
        assert history(alerts_only=True) == []
        configure_speed(150)
        assert client.post("/api/v1/simulation/start", headers=driver, json={
            "vehicle_count": 1, "reset": True,
        }).status_code == 200
        assert client.post("/api/v1/simulation/tick", headers=driver).status_code == 200
        speed_alert, = history(alerts_only=True)
        assert speed_alert["alert"]["kind"] == "speeding"
        assert "150 km/h" in speed_alert["alert"]["message"]
        assert [row["risk_score"] for row in history()][:2] == [51, 48]
        speeding = read_risk()
        assert speeding["vehicle"]["speed_kph"] == 150
        assert speeding["vehicle"]["timestamp"] != car["timestamp"]
        violations = client.get(f"/api/v1/speed/vehicle/{car['vehicle_id']}/violations", headers=driver)
        assert speeding["recent_violation_count"] == len(violations.json()) == 2
        assert speeding["risk_score"] == 51

        detection = client.post("/api/v1/ai/detections", headers=driver, json={
            "detection_id": f"risk-{uuid4().hex}",
            "vehicle_id": car["vehicle_id"],
            "camera_id": str(uuid4()),
            "timestamp": speeding["vehicle"]["timestamp"],
            "model_version": "risk-test",
            "processing_time_ms": 1,
            "detections": [{
                "class_id": 0, "class_name": "person", "confidence": 0.9,
                "bounding_box": {"x": 0.1, "y": 0.2, "width": 0.2, "height": 0.4},
                "hazard_type": "pedestrian", "hazard_severity": "high",
            }],
        })
        assert detection.status_code == 201, detection.text
        hazard_alert, persisted_speed_alert = history(alerts_only=True)
        assert hazard_alert["alert"]["kind"] == "camera_hazard"
        assert "Pedestrian" in hazard_alert["alert"]["message"]
        assert persisted_speed_alert["id"] == speed_alert["id"]
        combined = read_risk()
        hazard, = combined["nearby_camera_hazards"]
        assert hazard["distance_m"] == 0
        assert combined["risk_score"] == 81
        assert combined["overall_risk_level"] == "danger"
        assert hazard_alert["alert"]["hazard_id"] == hazard["id"]
        assert hazard_alert["risk_score"] == 81
        original_history = history()
        for _ in range(2):
            fresh = client.post(f"{risk_url}/refresh", headers=driver)
            assert fresh.status_code == 200, fresh.text
            assert fresh.json()[0]["id"] == hazard_alert["id"]
        assert history() == original_history

        assert client.get(risk_url, headers=other).json() == []
        assessment = {"vehicle_id": car["vehicle_id"], "location": car["location"]}
        assert client.post("/api/v1/risk/assessment", headers=other, json=assessment).status_code == 404
        own = client.post("/api/v1/risk/assessment", headers=driver, json=assessment)
        assert own.json()["location"] == speeding["vehicle"]["location"]
        assert own.json()["risk_score"] == combined["risk_score"]

        hazard_url = f"/api/v1/hazards/{hazard['id']}"
        assert client.post(f"{hazard_url}/acknowledge", headers=driver).status_code == 200
        acknowledged = read_risk()
        assert acknowledged["risk_score"] == combined["risk_score"]
        assert acknowledged["nearby_camera_hazards"][0]["status"] == "acknowledged"
        assert history()[0]["nearby_camera_hazards"][0]["status"] == "acknowledged"
        assert client.post(f"{hazard_url}/resolve", headers=driver).status_code == 200
        resolved = read_risk()
        assert resolved["risk_score"] == speeding["risk_score"]
        assert resolved["nearby_camera_hazards"] == []
        assert history()[0]["risk_score"] == 51
        configure_speed(10)
        assert client.post("/api/v1/simulation/start", headers=driver, json={
            "vehicle_count": 1, "reset": True,
        }).status_code == 200
        compliant = read_risk()
        assert compliant["vehicle"]["speed_kph"] == 10
        assert compliant["recent_violation_count"] == 2
        assert compliant["risk_score"] == 6
        assert client.post("/api/v1/simulation/stop", headers=driver).status_code == 200
        assert [row["risk_score"] for row in history()] == [6, 51, 81, 81, 51, 48, 0]
        assert [row["id"] for row in history(alerts_only=True)] == [hazard_alert["id"], speed_alert["id"]]


def test_speed_alert_cooldown_allows_a_new_speeding_episode(monkeypatch):
    monkeypatch.setattr(simulation, "DEMO_ROADS", ())
    monkeypatch.setattr(simulation, "FALLBACK_ROUTE", [
        {"lat": 47.2, "lng": -95.0}, {"lat": 47.22, "lng": -95.0},
    ])
    with TestClient(app) as client:
        driver = create_driver(client)

        def drive_at(speed):
            configured = client.patch("/api/v1/simulation/config", headers=driver, json={
                "speed_range_kph": [speed, speed],
            })
            assert configured.status_code == 200, configured.text
            started = client.post("/api/v1/simulation/start", headers=driver, json={"vehicle_count": 1, "reset": True})
            assert started.status_code == 200, started.text
            assessment, = client.get("/api/v1/risk/simulation", headers=driver).json()
            return assessment

        baseline = drive_at(10)
        advisory = baseline["vehicle"]["advisory"]["recommended_speed_kph"]
        history = f"/api/v1/risk/vehicle/{baseline['vehicle_id']}/history"

        def speeding_alerts():
            records = client.get(history, headers=driver, params={"alerts_only": True}).json()
            return [record for record in records if record["alert"]["kind"] == "speeding"]

        initial = drive_at(advisory + 4)
        first_alert, = speeding_alerts()
        higher = drive_at(advisory + 45)
        assert higher["risk_score"] > initial["risk_score"]
        assert higher["overall_risk_level"] != initial["overall_risk_level"]
        drive_at(advisory + 4)
        drive_at(advisory + 45)
        assert speeding_alerts() == [first_alert]

        drive_at(10)
        drive_at(advisory + 4)
        new_alert, saved = speeding_alerts()
        assert saved == first_alert
        assert new_alert["id"] != saved["id"]
        assert client.post("/api/v1/simulation/stop", headers=driver).status_code == 200


def test_camera_hazard_v2v_delivery_between_two_simulated_vehicles(monkeypatch):
    monkeypatch.setattr(simulation, "DEMO_ROADS", ())
    monkeypatch.setattr(simulation, "FALLBACK_ROUTE", [
        {"lat": 45.50, "lng": -122.66}, {"lat": 45.52, "lng": -122.66},
        {"lat": 45.54, "lng": -122.66},
    ])
    messages = "/api/v1/v2v/messages"
    broadcast = "/api/v1/v2v/broadcast"
    risk = "/api/v1/risk/simulation"
    with TestClient(app) as client:
        driver = create_driver(client)
        stranger = create_driver(client)
        assert client.get(messages).status_code == 401
        assert client.patch("/api/v1/simulation/config", headers=driver, json={
            "speed_range_kph": [10, 10],
        }).status_code == 200
        started = client.post("/api/v1/simulation/start", headers=driver, json={"vehicle_count": 2})
        assert started.status_code == 200, started.text
        sender, recipient = client.get("/api/v1/simulation/snapshot", headers=driver).json()
        sample = {
            "detection_id": f"v2v-{uuid4().hex}",
            "vehicle_id": sender["vehicle_id"], "camera_id": str(uuid4()),
            "timestamp": sender["timestamp"], "model_version": "v2v-test",
            "processing_time_ms": 1,
            "detections": [{
                "class_id": 0, "class_name": "person", "confidence": 0.9,
                "bounding_box": {"x": 0.1, "y": 0.2, "width": 0.2, "height": 0.4},
                "hazard_type": "pedestrian", "hazard_severity": "high",
            }],
        }
        detection = client.post("/api/v1/ai/detections", headers=driver, json=sample)
        assert detection.status_code == 201, detection.text
        hazards = client.get("/api/v1/hazards", headers=driver, params={"vehicle_id": sender["vehicle_id"]})
        hazard, = hazards.json()["data"]
        share = {"sender_vehicle_id": sender["vehicle_id"], "hazard_id": hazard["id"]}
        directed = share | {"recipient_vehicle_id": recipient["vehicle_id"]}
        assert client.post(messages, headers=driver, json=directed).status_code == 409
        assert client.post(broadcast, headers=driver, json=share).json() == {"sent": 0, "already_delivered": 0}
        assert client.get(messages, headers=driver).json()["total"] == 0

        pair = client.post("/api/v1/simulation/start", headers=driver, json={"scenario": "v2v_pair", "reset": True})
        assert pair.status_code == 200, pair.text
        assert pair.json()["vehicle_count"] == 2
        assert start_vehicle(client, stranger)
        assert client.post(broadcast, headers=stranger, json=share).status_code == 404
        context = client.get(f"/api/v1/v2v/simulation/context/{sender['vehicle_id']}", headers=driver)
        assert context.status_code == 200, context.text
        peer, = context.json()["peers"]
        assert peer == {"vehicle_id": recipient["vehicle_id"], "label": "SIM-002", "distance_m": 50}
        assert hazard["id"] in {item["id"] for item in context.json()["hazards"]}

        for vehicle in (sender, recipient):
            registered = client.post("/api/v1/devices", headers=driver, json={
                "device_id": f"{vehicle['label']}-radio-{uuid4().hex}", "device_type": "simulated",
            })
            assert registered.status_code == 201, registered.text
            paired = client.patch(f"/api/v1/devices/{registered.json()['id']}", headers=driver, json={
                "vehicle_id": vehicle["vehicle_id"],
            })
            assert paired.status_code == 200, paired.text
        # Restart the pair to generate heartbeats at the route position where the hazard was shared.
        assert client.post("/api/v1/simulation/start", headers=driver, json={
            "scenario": "v2v_pair", "reset": True,
        }).status_code == 200
        devices = client.get("/api/v1/devices", headers=driver, params={"status": "online"}).json()["data"]
        assert {device["vehicle_id"] for device in devices} == {sender["vehicle_id"], recipient["vehicle_id"]}
        assert all(device["last_heartbeat_at"] for device in devices)

        def assessments(path=risk):
            request = client.post if path.endswith("/refresh") else client.get
            response = request(path, headers=driver)
            assert response.status_code == 200, response.text
            return {row["vehicle_id"]: row for row in response.json()}

        def receiver_alerts():
            response = client.get(f"/api/v1/risk/vehicle/{recipient['vehicle_id']}/history", headers=driver,
                                  params={"alerts_only": True})
            assert response.status_code == 200, response.text
            return [row for row in response.json() if row["alert"]["kind"] == "v2v_hazard"]

        before = assessments()
        assert before[sender["vehicle_id"]]["risk_score"] == 30
        assert before[recipient["vehicle_id"]]["risk_score"] == 30
        assert before[recipient["vehicle_id"]]["nearby_v2v_hazards"] == []
        delivery = client.post(broadcast, headers=driver, json=share)
        assert delivery.status_code == 200, delivery.text
        assert delivery.json() == {"sent": 1, "already_delivered": 0}
        assert client.post(broadcast, headers=driver, json=share).json() == {"sent": 0, "already_delivered": 1}
        inbox = {"vehicle_id": recipient["vehicle_id"], "direction": "received"}
        received, = client.get(messages, headers=driver, params=inbox | {"active_only": True}).json()["data"]
        assert received["message_type"] == "hazard_alert"
        assert received["priority"] == "high"
        assert received["source"] == "simulated"
        assert received["hazard_event_id"] == hazard["id"]
        assert received["payload"]["hazard_location"] == hazard["location"]
        assert received["payload"]["recipient_label"] == "SIM-002"
        assert received["expires_at"] > received["created_at"]
        alert, = receiver_alerts()
        assert alert["risk_score"] == 35.6
        assert alert["alert"]["v2v_message_id"] == received["id"]
        assert alert["alert"]["hazard_id"] == hazard["id"]
        assert alert["alert"]["expires_at"] == received["expires_at"]
        assert "SIM-001 shared a hazard" in alert["alert"]["message"]
        after = assessments()
        assert after[sender["vehicle_id"]]["risk_score"] == before[sender["vehicle_id"]]["risk_score"]
        assert after[sender["vehicle_id"]]["nearby_v2v_hazards"] == []
        assert after[recipient["vehicle_id"]]["risk_score"] == 35.6
        assert after[recipient["vehicle_id"]]["nearby_v2v_hazards"][0]["message_id"] == received["id"]
        assert client.post(messages, headers=driver, json=directed).json()["id"] == received["id"]
        assert assessments(f"{risk}/refresh")[recipient["vehicle_id"]]["id"] == alert["id"]
        assert receiver_alerts() == [alert]
        assert client.get(messages, headers=driver, params={
            "vehicle_id": sender["vehicle_id"], "direction": "sent",
        }).json()["data"] == [received]
        detail = f"{messages}/{received['id']}"
        assert client.get(detail, headers=stranger).status_code == 404
        assert client.get(messages, headers=stranger, params=inbox).status_code == 404
        assert client.get(messages, headers=stranger).json()["total"] == 0

        assert client.post(f"/api/v1/hazards/{hazard['id']}/resolve", headers=driver).status_code == 200
        assert assessments()[recipient["vehicle_id"]]["risk_score"] == 0
        assert receiver_alerts() == [alert]
        assert client.get(messages, headers=driver, params=inbox | {"active_only": True}).json()["data"] == []
        assert client.post(broadcast, headers=driver, json=share).status_code == 404

        # A warning beyond local camera range can reach the receiver through its nearer peer.
        sender, recipient = client.get("/api/v1/simulation/snapshot", headers=driver).json()
        lng, lat = sender["location"]["coordinates"]
        remote = client.post("/api/v1/ai/detections", headers=driver, json=sample | {
            "detection_id": f"v2v-remote-{uuid4().hex}", "timestamp": sender["timestamp"],
            "location": {"type": "Point", "coordinates": [lng, lat + 0.00415]},
        })
        assert remote.status_code == 201, remote.text
        open_camera = client.get("/api/v1/hazards", headers=driver, params={
            "vehicle_id": sender["vehicle_id"], "open_only": True,
        })
        remote_hazard, = open_camera.json()["data"]
        assert assessments()[recipient["vehicle_id"]]["risk_score"] == 0
        assert client.post(broadcast, headers=driver, json=share | {
            "hazard_id": remote_hazard["id"],
        }).json()["sent"] == 1
        remote_risk = assessments()[recipient["vehicle_id"]]
        assert remote_risk["risk_score"] == 11.2
        assert remote_risk["nearby_camera_hazards"] == []
        assert remote_risk["nearby_v2v_hazards"][0]["distance_m"] > 500
        assert len(receiver_alerts()) == 2

        class AfterExpiry(datetime):
            @classmethod
            def now(cls, tz=None):
                return datetime.now(tz) + timedelta(seconds=61)

        with monkeypatch.context() as expiry:
            expiry.setattr(risk_engine, "datetime", AfterExpiry)
            expired = assessments()[recipient["vehicle_id"]]
            assert expired["risk_score"] == 0
            assert expired["nearby_v2v_hazards"] == []
        assert len(receiver_alerts()) == 2
        assert client.post(f"/api/v1/hazards/{remote_hazard['id']}/resolve", headers=driver).status_code == 200
        assert client.post("/api/v1/simulation/stop", headers=driver).status_code == 200
        histories = client.get(messages, headers=driver, params=inbox).json()["data"]
        assert len(histories) == 2
        history = next(row for row in histories if row["id"] == received["id"])
        assert not history["is_active"]
        assert history["id"] == received["id"]
        assert client.get(detail, headers=driver).json() == history
        assert client.post("/api/v1/simulation/stop", headers=stranger).status_code == 200
