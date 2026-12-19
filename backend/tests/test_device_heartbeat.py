from datetime import datetime, timedelta
from uuid import uuid4

from fastapi.testclient import TestClient

from app.main import app
from app.services import device_service

from test_camera_hazards import create_driver, pytestmark


def test_register_pair_and_heartbeat_simulated_device(monkeypatch):
    devices = "/api/v1/devices"
    simulation = "/api/v1/simulation"
    with TestClient(app) as client:
        driver = create_driver(client)
        other = create_driver(client)
        registration = {"device_id": f"radio-{uuid4().hex}", "device_type": "simulated"}
        assert client.post(devices, json=registration).status_code == 401
        created = client.post(devices, headers=driver, json=registration)
        assert created.status_code == 201, created.text
        device = created.json()
        assert device["status"] == "offline"
        assert device["device_type"] == "simulated"
        assert device["vehicle_id"] is None
        assert device["last_heartbeat_at"] is None
        assert client.post(devices, headers=driver, json=registration).status_code == 409
        assert client.get(devices, headers=other).json()["data"] == []
        assert client.get(f"{devices}/types").json()[0] == "simulated"

        path = f"{devices}/{device['id']}"
        status_url = f"{path}/status"
        heartbeat_url = f"{path}/heartbeat"
        assert client.get(status_url, headers=other).status_code == 404
        assert client.post(heartbeat_url, headers=other).status_code == 404
        assert client.post(heartbeat_url, headers=driver).status_code == 409
        assert client.patch(path, headers=driver, json={"status": "online"}).status_code == 422

        for account in (driver, other):
            started = client.post(f"{simulation}/start", headers=account, json={"scenario": "v2v_pair"})
            assert started.status_code == 200, started.text
        car, second_car = client.get(f"{simulation}/snapshot", headers=driver).json()
        other_car = client.get(f"{simulation}/snapshot", headers=other).json()[0]
        assert client.patch(path, headers=driver, json={"vehicle_id": other_car["vehicle_id"]}).status_code == 404
        assert client.patch(path, headers=other, json={"vehicle_id": other_car["vehicle_id"]}).status_code == 404
        assert client.get(status_url, headers=driver).json()["last_heartbeat_at"] is None

        pair = client.patch(path, headers=driver, json={"vehicle_id": car["vehicle_id"]})
        assert pair.status_code == 200, pair.text
        assert pair.json()["vehicle_id"] == car["vehicle_id"]
        assert pair.json()["status"] == "offline"
        assert client.post(f"{simulation}/tick", headers=driver).status_code == 200
        first = client.get(status_url, headers=driver).json()
        assert first["status"] == "online"
        assert first["last_heartbeat_at"]
        assert client.get(devices, headers=driver, params={
            "status": "online", "vehicle_id": car["vehicle_id"], "type": "simulated",
        }).json()["data"] == [first]
        assert client.post(f"{simulation}/tick", headers=driver).status_code == 200
        second = client.get(status_url, headers=driver).json()
        assert datetime.fromisoformat(second["last_heartbeat_at"]) > datetime.fromisoformat(first["last_heartbeat_at"])

        assert client.post(f"{simulation}/stop", headers=driver).status_code == 200
        with monkeypatch.context() as expired:
            expired.setattr(device_service, "HEARTBEAT_TIMEOUT", timedelta(0))
            offline = client.get(status_url, headers=driver).json()
            assert offline["status"] == "offline"
            assert offline["last_heartbeat_at"] == second["last_heartbeat_at"]
            assert client.get(devices, headers=driver, params={"status": "online"}).json()["total"] == 0
        ping = client.post(heartbeat_url, headers=driver)
        assert ping.status_code == 200, ping.text
        assert ping.json()["status"] == "online"
        assert datetime.fromisoformat(ping.json()["last_heartbeat_at"]) > datetime.fromisoformat(second["last_heartbeat_at"])

        re_pair = client.patch(path, headers=driver, json={"vehicle_id": second_car["vehicle_id"]})
        assert re_pair.json()["status"] == "offline"
        assert re_pair.json()["last_heartbeat_at"] is None
        assert client.post(heartbeat_url, headers=driver).json()["vehicle_id"] == second_car["vehicle_id"]
        unpaired = client.patch(path, headers=driver, json={"vehicle_id": None})
        assert unpaired.json()["vehicle_id"] is None
        assert unpaired.json()["last_heartbeat_at"] is None
        assert client.post(heartbeat_url, headers=driver).status_code == 409
        assert client.get(path, headers=driver).json()["status"] == "offline"
        assert client.post(f"{simulation}/stop", headers=other).status_code == 200
