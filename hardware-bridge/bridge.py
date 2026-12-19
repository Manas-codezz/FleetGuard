"""Relay ESP-NOW radio frames between a serial gateway and FleetGuard."""

import argparse
from collections import deque
from datetime import datetime, timezone
import json
import logging
import os
import re
import time
from urllib.error import HTTPError
from urllib.parse import urlparse
from urllib.request import HTTPRedirectHandler, Request, build_opener
from uuid import UUID

MAX_FRAME_BYTES = 234
MAX_LINE_BYTES = 12 + 1 + MAX_FRAME_BYTES
MAC_PATTERN = re.compile(r"[0-9a-f]{12}")
LOG = logging.getLogger(__name__)


def decode_radio_event(line):
    mac, raw = line.decode("ascii").split("\t", 1)
    if not MAC_PATTERN.fullmatch(mac) or len(raw) > MAX_FRAME_BYTES:
        raise ValueError("Invalid radio envelope")
    kind, event_id, epoch, *fields = json.loads(raw)
    payload = {"kind": {"b": "heartbeat", "t": "telemetry", "h": "hazard", "a": "ack"}[kind]}
    if kind == "t" and len(fields) in (4, 7):
        lat, lng, speed, heading, *acceleration = fields
        payload.update(location={"type": "Point", "coordinates": [lng, lat]}, speed_kph=speed, heading=heading)
        if acceleration:
            payload["acceleration"] = dict(zip(("x", "y", "z"), acceleration))
    elif kind == "h" and len(fields) == 1:
        payload["hazard_id"] = str(UUID(fields[0]))
    elif kind == "a" and len(fields) == 1:
        payload["message_id"] = str(UUID(fields[0]))
    elif kind != "b" or fields:
        raise ValueError("Invalid radio payload length")
    return {
        "version": 1, "mac": mac, "event_id": str(UUID(event_id)),
        "timestamp": datetime.fromtimestamp(epoch, timezone.utc).isoformat(), "event": payload,
    }


def encode_alert(alert):
    lng, lat = alert["location"]["coordinates"]
    payload = [
        "w", UUID(alert["message_id"]).hex, UUID(alert["hazard_id"]).hex,
        round(lat, 6), round(lng, 6), alert["severity"],
        int(datetime.fromisoformat(alert["expires_at"].replace("Z", "+00:00")).timestamp()),
    ]
    return (alert["mac"] + "\t" + json.dumps(payload, separators=(",", ":")) + "\n").encode("ascii")


class GatewayHTTP:
    def __init__(self, base_url, token):
        url = urlparse(base_url)
        local_http = url.scheme == "http" and url.hostname in {"localhost", "127.0.0.1", "::1"}
        if not url.hostname or (url.scheme != "https" and not local_http):
            raise ValueError("Use HTTPS for gateways outside localhost")
        if url.username or url.password or url.query or url.fragment:
            raise ValueError("Use an API URL without credentials, query, or fragment")
        self.base_url = base_url.rstrip("/") + "/api/v1/gateway"
        self.headers = {"Authorization": f"Bearer {token}", "Content-Type": "application/json"}
        self.opener = build_opener(NoRedirect())

    def request(self, path, event=None):
        data = json.dumps(event, allow_nan=False).encode() if event is not None else None
        with self.opener.open(Request(self.base_url + path, data=data, headers=self.headers), timeout=3) as response:
            return response.status, json.load(response)


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


class GatewayBridge:
    def __init__(self, request):
        self.request = request
        self.events = deque()
        self.partial = bytearray()
        self.discarding = False
        self.next_poll = 0
        self.retry_at = 0

    def read_serial(self, data):
        for byte in data:
            if byte == 10:
                if not self.discarding and self.partial:
                    self.enqueue(bytes(self.partial).rstrip(b"\r"))
                self.partial.clear()
                self.discarding = False
            elif len(self.partial) < MAX_LINE_BYTES and not self.discarding:
                self.partial.append(byte)
            else:
                self.discarding = True

    def enqueue(self, line):
        try:
            event = decode_radio_event(line)
            json.dumps(event, allow_nan=False)
        except (ValueError, TypeError, KeyError, OverflowError, OSError):
            LOG.warning("Dropped malformed radio frame")
            return
        if len(self.events) == 128:
            LOG.warning("Dropped radio frame because the retry queue is full")
            return
        self.events.append(event)

    def request_status(self, path, event=None):
        try:
            return self.request(path, event)
        except HTTPError as failure:
            failure.close()
            return failure.code, None
        except OSError:
            return 503, None

    def pump(self, write_serial, *, monotonic=time.monotonic):
        """Flush a bounded batch, then offer pending alerts to the radio."""
        if monotonic() < self.retry_at:
            return
        for _ in range(min(len(self.events), 8)):
            status, _ = self.request_status("/events", self.events[0])
            if status in {401, 429} or status >= 500:
                self.retry_at = monotonic() + 2
                return
            if not 200 <= status < 300:
                LOG.warning("Gateway rejected a radio event (%d)", status)
            self.events.popleft()
        now = monotonic()
        if now < self.next_poll:
            return
        self.next_poll = now + 2
        status, alerts = self.request_status("/outbox")
        if status == 200:
            for alert in alerts:
                write_serial(encode_alert(alert))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--api", default=os.environ.get("FLEETGUARD_API_URL", "http://localhost:8000"))
    parser.add_argument("--port", default=os.environ.get("GATEWAY_SERIAL_PORT"), required=not os.environ.get("GATEWAY_SERIAL_PORT"))
    parser.add_argument("--baud", type=int, default=int(os.environ.get("GATEWAY_BAUD_RATE", "115200")))
    args = parser.parse_args()
    token = os.environ.get("FLEETGUARD_GATEWAY_TOKEN")
    if not token:
        parser.error("Set FLEETGUARD_GATEWAY_TOKEN")
    logging.basicConfig(level=logging.INFO)
    import serial

    bridge = GatewayBridge(GatewayHTTP(args.api, token).request)
    while True:
        try:
            with serial.Serial(args.port, args.baud, timeout=0.2, write_timeout=2) as port:
                LOG.info("Serial gateway connected")
                while True:
                    bridge.read_serial(port.read(min(512, port.in_waiting or 1)))
                    bridge.pump(port.write)
        except (serial.SerialException, OSError):
            bridge.partial.clear()
            bridge.discarding = False
            LOG.warning("Serial gateway disconnected; reconnecting")
            time.sleep(2)


if __name__ == "__main__":
    main()
