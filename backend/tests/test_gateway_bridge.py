import hashlib
import hmac
import importlib.util
import json
import os
from datetime import datetime, timedelta, timezone
from pathlib import Path
from uuid import uuid4

import pytest
from httpx import Client
from fastapi.testclient import TestClient

from app.main import app
from app.services import gateway_service
from test_camera_hazards import create_driver

BRIDGE_DIR = Path(__file__).resolve().parents[2] / "hardware-bridge"


def load(name, path):
    spec = importlib.util.spec_from_file_location(name, path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


bridge = load("gateway_bridge_test", BRIDGE_DIR / "bridge.py")
radio_auth = load("radio_auth_test", BRIDGE_DIR / "esp32" / "radio_auth.py")


def test_radio_frame_authentication():
    key = b"test-only-key".ljust(32, b"\x00")
    payload = b'["b","event",100]'
    frame = radio_auth.seal(payload, key, b"up")
    assert frame == hmac.new(key, b"up" + payload, hashlib.sha256).digest()[:16] + payload
    assert radio_auth.open_frame(frame, key, b"up") == payload
    assert radio_auth.open_frame(frame, key, b"down") is None
    assert radio_auth.open_frame(frame[:-1] + b"!", key, b"up") is None


@pytest.mark.skipif(os.environ.get("RUN_DATABASE_TESTS") != "1", reason="Requires migrated PostgreSQL")
def test_two_radios_exchange_hazard_through_simulated_serial_gateway(monkeypatch):
    gateway_api = "/api/v1/gateway"
    device_api = "/api/v1/devices"
    live_url = os.environ.get("GATEWAY_TEST_BASE_URL")
    with (Client(base_url=live_url, timeout=20) if live_url else TestClient(app)) as client:
        owner = create_driver(client)
        stranger = create_driver(client)

        def checked(response):
            assert response.is_success, response.text
            return response.json()

        def register(kind, vehicle=None):
            return checked(client.post(device_api, headers=owner, json={
                "device_id": f"{kind}-{uuid4().hex}", "device_type": kind, "vehicle_id": vehicle,
            }))

        started = client.post("/api/v1/simulation/start", headers=owner, json={"scenario": "v2v_pair"})
        assert started.status_code == 200, started.text
        sender, receiver = checked(client.get("/api/v1/simulation/snapshot", headers=owner))
        checked(client.post("/api/v1/simulation/stop", headers=owner))
        tx = register("simulated", sender["vehicle_id"])
        rx = register("simulated", receiver["vehicle_id"])
        gateway = register("gateway")
        tx_mac, rx_mac = "021122334455", "021122334466"
        enrollment = {"nodes": {tx_mac: tx["id"], rx_mac: rx["id"]}}
        provisioning = f"{gateway_api}/{gateway['id']}/credentials"
        assert client.put(provisioning, headers=stranger, json=enrollment).status_code == 404
        key = checked(client.put(provisioning, headers=owner, json=enrollment))["token"]
        headers = {"Authorization": f"Bearer {key}"}
        live_transport = bridge.GatewayHTTP(live_url, key) if live_url else None
        assert client.get(f"{gateway_api}/outbox", headers=owner).status_code == 401
        clock = 100
        lose_next_reply = True

        def request(path, event):
            nonlocal lose_next_reply
            if live_transport:
                status, result = live_transport.request(path, event)
            else:
                response = (client.get(gateway_api + path, headers=headers) if event is None
                            else client.post(gateway_api + path, headers=headers, json=event))
                status, result = response.status_code, response.json()
            if event and lose_next_reply:
                assert status == 200, result
                lose_next_reply = False
                raise OSError("simulated network disconnect after server commit")
            return status, result

        def frame(mac, kind, *fields, epoch=None):
            payload = [kind, uuid4().hex, datetime.now(timezone.utc).timestamp() if epoch is None else epoch, *fields]
            return (mac + "\t" + json.dumps(payload, separators=(",", ":")) + "\n").encode()

        proxy = bridge.GatewayBridge(request)
        out = []
        sample = frame(tx_mac, "t", 43.1, -121.1, 19, 90, 0.1, 0.2, 0.3)
        # The serial API may split a frame before the newline.
        proxy.read_serial(sample[:20])
        proxy.read_serial(sample[20:])
        proxy.read_serial(frame(rx_mac, "t", 43.1002, -121.1, 21, 90))
        proxy.read_serial(frame(tx_mac, "b"))
        proxy.read_serial(frame(rx_mac, "b"))
        proxy.pump(out.append, monotonic=lambda: clock)
        assert len(proxy.events) == 4
        clock += 2
        proxy.pump(out.append, monotonic=lambda: clock)
        assert not proxy.events
        assert out == []
        tx_telemetry = f"/api/v1/telemetry/vehicle/{sender['vehicle_id']}"
        reading = checked(client.get(f"{tx_telemetry}/latest", headers=owner))
        assert reading["location"]["coordinates"] == [-121.1, 43.1]
        assert reading["acceleration"]["z"] == 0.3
        assert reading["source"] == "simulated"
        assert client.get(f"{tx_telemetry}/latest", headers=stranger).status_code == 404
        assert len(checked(client.get(tx_telemetry, headers=owner))) == 2  # One simulator seed and one radio event.
        for device in [tx, rx, gateway]:
            assert checked(client.get(f"{device_api}/{device['id']}/status", headers=owner))["status"] == "online"
        assert client.post(f"{gateway_api}/events", headers=headers, json=bridge.decode_radio_event(
            frame("021122334477", "b").strip(),
        )).status_code == 404
        assert client.post(f"{gateway_api}/events", headers=headers, json=bridge.decode_radio_event(
            frame(tx_mac, "b", epoch=1).strip(),
        )).status_code == 422

        captured = checked(client.post("/api/v1/ai/detections", headers=owner, json={
            "detection_id": f"gateway-{uuid4().hex}", "vehicle_id": sender["vehicle_id"],
            "camera_id": str(uuid4()), "timestamp": reading["timestamp"],
            "model_version": "gateway-integration", "processing_time_ms": 1,
            "detections": [{
                "class_id": 0, "class_name": "person", "confidence": 0.99,
                "bounding_box": {"x": 0.1, "y": 0.2, "width": 0.3, "height": 0.4},
                "hazard_type": "pedestrian", "hazard_severity": "high",
            }],
        }))
        hazards = checked(client.get("/api/v1/hazards", headers=owner, params={
            "vehicle_id": sender["vehicle_id"], "open_only": True,
        }))["data"]
        hazard = next(row for row in hazards if row["ai_detection_id"] == captured["id"])
        proxy.read_serial(frame(tx_mac, "h", hazard["id"]))
        clock += 2
        proxy.pump(out.append, monotonic=lambda: clock)
        downlink, = out
        address, encoded = downlink.decode().strip().split("\t")
        kind, message_id, hazard_id, lat, lng, severity, expires = json.loads(encoded)
        assert (address, kind, hazard_id, lat, lng, severity) == (
            rx_mac, "w", hazard["id"].replace("-", ""), 43.1, -121.1, "high",
        )
        assert expires > datetime.now(timezone.utc).timestamp()
        inbox = {"vehicle_id": receiver["vehicle_id"], "direction": "received", "active_only": True}
        assert checked(client.get("/api/v1/v2v/messages", headers=owner, params=inbox))["data"] == []
        forged_ack = client.post(f"{gateway_api}/events", headers=headers, json=bridge.decode_radio_event(
            frame(tx_mac, "a", message_id).strip(),
        ))
        assert forged_ack.status_code == 404
        # A new host bridge replays the unacknowledged alert after a reconnect.
        restarted = bridge.GatewayBridge(request)
        out.clear()
        restarted.pump(out.append, monotonic=lambda: clock)
        assert out == [downlink]
        restarted.read_serial(frame(rx_mac, "a", message_id, epoch=int(datetime.now(timezone.utc).timestamp())))
        clock += 2
        out.clear()
        restarted.pump(out.append, monotonic=lambda: clock)
        assert out == []
        received, = checked(client.get("/api/v1/v2v/messages", headers=owner, params=inbox))["data"]
        assert received["id"].replace("-", "") == message_id
        risk_alerts = checked(client.get(
            f"/api/v1/risk/vehicle/{receiver['vehicle_id']}/history", headers=owner, params={"alerts_only": True},
        ))
        assert risk_alerts[0]["alert"]["v2v_message_id"] == received["id"]

        # The receiving radio can share back; an unacknowledged warning won't appear as received.
        assert checked(client.post(f"{gateway_api}/events", headers=headers, json=bridge.decode_radio_event(
            frame(rx_mac, "h", hazard["id"]).strip(),
        )))["queued"] == 1
        reverse, = checked(client.get(f"{gateway_api}/outbox", headers=headers))
        assert reverse["mac"] == tx_mac
        reverse_inbox = inbox | {"vehicle_id": sender["vehicle_id"]}
        assert checked(client.get("/api/v1/v2v/messages", headers=owner, params=reverse_inbox))["data"] == []

        if not live_url:
            class ExpiredClock(datetime):
                @classmethod
                def now(cls, tz=None):
                    return datetime.now(tz) + timedelta(seconds=61)

            with monkeypatch.context() as expiry:
                expiry.setattr(gateway_service, "datetime", ExpiredClock)
                assert checked(client.get(f"{gateway_api}/outbox", headers=headers)) == []

        replacement = checked(client.put(provisioning, headers=owner, json=enrollment))["token"]
        assert replacement != key
        assert client.get(f"{gateway_api}/outbox", headers=headers).status_code == 401


@pytest.mark.skipif(os.environ.get("RUN_DATABASE_TESTS") != "1", reason="Requires migrated PostgreSQL")
def test_hardware_profile_records_gateway_telemetry_without_simulation():
    with TestClient(app) as client:
        owner = create_driver(client)
        vehicle = client.post("/api/v1/vehicles", headers=owner, json={"vehicle_id": f"bench-{uuid4().hex}"})
        assert vehicle.status_code == 201, vehicle.text
        vehicle_id = vehicle.json()["id"]
        device = client.post("/api/v1/devices", headers=owner, json={
            "device_id": f"esp32-{uuid4().hex}", "device_type": "esp32_vehicle_a", "vehicle_id": vehicle_id,
        })
        assert device.status_code == 201, device.text
        gateway = client.post("/api/v1/devices", headers=owner, json={
            "device_id": f"gateway-{uuid4().hex}", "device_type": "gateway",
        })
        assert gateway.status_code == 201, gateway.text
        mac = "021122334455"
        key = client.put(f"/api/v1/gateway/{gateway.json()['id']}/credentials", headers=owner, json={
            "nodes": {mac: device.json()["id"]},
        })
        assert key.status_code == 200, key.text
        sample = ["t", uuid4().hex, int(datetime.now(timezone.utc).timestamp()), 42.0, -121.0, 20, 90]
        event = bridge.decode_radio_event(f"{mac}\t{json.dumps(sample)}".encode())
        posted = client.post("/api/v1/gateway/events", headers={
            "Authorization": f"Bearer {key.json()['token']}",
        }, json=event)
        assert posted.status_code == 200, posted.text
        saved = client.get(f"/api/v1/telemetry/vehicle/{vehicle_id}/latest", headers=owner)
        assert saved.json()["id"] == posted.json()["telemetry_id"]
        assert saved.json()["source"] == "hardware"
        assert saved.json()["is_simulated"] is False
