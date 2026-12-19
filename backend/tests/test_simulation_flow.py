import os
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient

from app.main import app


def test_openapi_exposes_simulation_and_speed_history():
    paths = app.openapi()["paths"]
    assert "/api/v1/simulation/snapshot" in paths
    assert "/api/v1/speed/vehicle/{vehicle_id}/history" in paths
    assert "/api/v1/speed/vehicle/{vehicle_id}/violations" in paths


@pytest.mark.skipif(
    os.environ.get("RUN_DATABASE_TESTS") != "1",
    reason="Requires a disposable, migrated PostgreSQL database",
)
def test_simulator_saves_moving_telemetry_and_advisory_for_signed_in_driver():
    with TestClient(app) as client:
        assert client.get("/ready").status_code == 200
        assert client.get("/api/v1/simulation/snapshot").status_code == 401

        def create_driver():
            email = f"simulation-{uuid4().hex}@example.com"
            password = "simulation-test-password"
            account = client.post(
                "/api/v1/auth/register",
                json={"email": email, "password": password, "role": "admin"},
            )
            assert account.status_code == 201, account.text
            assert account.json()["role"] == "driver"
            login = client.post("/api/v1/auth/login", data={"username": email, "password": password})
            assert login.status_code == 200, login.text
            return {"Authorization": f"Bearer {login.json()['access_token']}"}

        driver = create_driver()
        other_driver = create_driver()

        config_url = "/api/v1/simulation/config"
        config = client.patch(
            config_url, headers=driver, json={"update_interval_ms": 10000, "speed_range_kph": [150, 150]},
        )
        assert config.status_code == 200, config.text
        start = client.post("/api/v1/simulation/start", headers=driver, json={"vehicle_count": 1})
        assert start.status_code == 200, start.text
        snapshot_url = "/api/v1/simulation/snapshot"
        initial = client.get(snapshot_url, headers=driver)
        assert initial.status_code == 200, initial.text
        first, = initial.json()

        paced_tick = client.post("/api/v1/simulation/tick?paced=true", headers=driver)
        assert paced_tick.status_code == 200, paced_tick.text
        assert paced_tick.json()["records_generated"] == 0
        assert client.get(snapshot_url, headers=driver).json() == initial.json()

        tick = client.post("/api/v1/simulation/tick", headers=driver)
        assert tick.status_code == 200, tick.text
        snapshot = client.get(snapshot_url, headers=driver)
        assert snapshot.status_code == 200, snapshot.text
        current, = snapshot.json()

        assert current["location"] != first["location"]
        assert current["source"] == "simulated"
        assert 0 <= current["heading"] < 360
        assert current["advisory"]["current_speed_kph"] == current["speed_kph"]
        assert current["advisory"]["created_at"] == current["timestamp"]
        assert current["advisory"]["recommended_speed_kph"] > 0
        assert current["speed_kph"] > current["advisory"]["recommended_speed_kph"]

        vehicle_id = current["vehicle_id"]
        history = client.get(f"/api/v1/speed/vehicle/{vehicle_id}/history", headers=driver)
        assert history.status_code == 200, history.text
        assert [advice["id"] for advice in history.json()] == [
            current["advisory"]["id"], first["advisory"]["id"],
        ]
        violation_url = f"/api/v1/speed/vehicle/{vehicle_id}/violations"
        violations = client.get(violation_url, headers=driver, params={"source": "simulated"})
        assert violations.status_code == 200, violations.text
        assert violations.json() == history.json()
        filtered = client.get(violation_url, headers=driver, params={"start_time": current["timestamp"]})
        assert filtered.json() == [current["advisory"]]
        assert client.get(violation_url).status_code == 401
        assert client.get(violation_url, headers=other_driver).status_code == 404
        telemetry = client.get(f"/api/v1/telemetry/vehicle/{vehicle_id}/latest", headers=driver)
        assert telemetry.status_code == 200, telemetry.text
        assert telemetry.json()["location"] == current["location"]
        assert telemetry.json()["is_simulated"]
        assert client.get(snapshot_url, headers=other_driver).json() == []

        stop = client.post("/api/v1/simulation/stop", headers=driver)
        assert stop.status_code == 200
        assert not stop.json()["running"]
        assert client.post("/api/v1/simulation/tick", headers=driver).status_code == 409
        assert client.get(snapshot_url, headers=driver).json() == snapshot.json()

        compliant_config = client.patch(config_url, headers=driver, json={"speed_range_kph": [10, 10]})
        assert compliant_config.status_code == 200, compliant_config.text
        restarted = client.post("/api/v1/simulation/start", headers=driver, json={"vehicle_count": 1})
        assert restarted.status_code == 200, restarted.text
        compliant, = client.get(snapshot_url, headers=driver).json()
        assert compliant["vehicle_id"] == vehicle_id
        assert compliant["speed_kph"] < compliant["advisory"]["recommended_speed_kph"]
        assert client.get(violation_url, headers=driver).json() == violations.json()
        assert client.get(f"/api/v1/speed/vehicle/{vehicle_id}/history", headers=driver).json()[0] == compliant["advisory"]
        assert client.post("/api/v1/simulation/stop", headers=driver).status_code == 200
