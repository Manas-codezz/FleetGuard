"""Authenticated frame envelope shared by the gateway and its radio peers."""

import hashlib

TAG_SIZE = 16
MAX_PAYLOAD = 234


def tag(payload, key, direction):
    padded = key + bytes(64 - len(key))
    inner = hashlib.sha256(bytes(value ^ 0x36 for value in padded) + direction + payload).digest()
    return hashlib.sha256(bytes(value ^ 0x5C for value in padded) + inner).digest()[:TAG_SIZE]


def seal(payload, key, direction):
    if not 0 < len(payload) <= MAX_PAYLOAD:
        raise ValueError("Radio payload is outside the permitted size")
    return tag(payload, key, direction) + payload


def open_frame(frame, key, direction):
    if not TAG_SIZE < len(frame) <= TAG_SIZE + MAX_PAYLOAD:
        return None
    payload = frame[TAG_SIZE:]
    difference = 0
    for actual, expected in zip(frame[:TAG_SIZE], tag(payload, key, direction)):
        difference |= actual ^ expected
    return payload if difference == 0 else None
