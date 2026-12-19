"""Vehicle-side MicroPython adapter for GPS/IMU inputs and acknowledged alerts."""

import binascii
import json
import os
import time

import espnow
import network

from radio_auth import open_frame, seal


def unix_time():
    epoch_offset = 946684800 if time.gmtime(0)[0] == 2000 else 0
    return time.time() + epoch_offset


class VehicleRadio:
    def __init__(self, gateway_mac, channel, pmk, lmk, auth_key):
        self.gateway_mac = gateway_mac
        self.auth_key = auth_key
        self.station = network.WLAN(network.WLAN.IF_STA)
        self.station.active(True)
        self.station.disconnect()
        self.station.config(channel=channel)
        self.radio = espnow.ESPNow()
        self.radio.active(True)
        self.radio.set_pmk(pmk)
        self.radio.add_peer(gateway_mac, lmk=lmk, channel=channel, encrypt=True)
        self.received = {}

    def frame(self, kind, *fields, timestamp=None):
        """Build once and retain these bytes for retries of the same event."""
        event_id = binascii.hexlify(os.urandom(16)).decode()
        encoded = json.dumps([kind, event_id, unix_time() if timestamp is None else timestamp, *fields]).encode()
        return seal(encoded, self.auth_key, b"up")

    def send(self, frame):
        return self.radio.send(self.gateway_mac, frame)

    def heartbeat(self):
        return self.send(self.frame("b"))

    def telemetry(self, lat, lng, speed_kph, heading, acceleration=(), timestamp=None):
        return self.send(self.frame("t", lat, lng, speed_kph, heading, *acceleration, timestamp=timestamp))

    def share_hazard(self, hazard_id):
        return self.send(self.frame("h", hazard_id))

    def poll(self, on_alert):
        """Apply an alert once and ACK it after the application accepts it."""
        address, frame = self.radio.recv(0)
        if address != self.gateway_mac or not frame:
            return False
        payload = open_frame(frame, self.auth_key, b"down")
        if payload is None:
            return False
        try:
            kind, message_id, hazard_id, lat, lng, severity, expires_at = json.loads(payload)
        except (ValueError, TypeError):
            return False
        now = unix_time()
        if kind != "w" or expires_at <= now:
            return False
        for identifier, expiry in list(self.received.items()):
            if expiry <= now:
                del self.received[identifier]
        if message_id not in self.received:
            if len(self.received) >= 64 or not on_alert(message_id, hazard_id, lat, lng, severity, expires_at):
                return False
            self.received[message_id] = expires_at
        return self.send(self.frame("a", message_id))
