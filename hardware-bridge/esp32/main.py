"""MicroPython firmware for an enrolled, encrypted ESP-NOW serial gateway."""

import binascii
import time

import espnow
import network
from machine import Pin, UART

from gateway_config import CHANNEL, PEERS, PMK, UART_RX, UART_TX
from radio_auth import MAX_PAYLOAD, open_frame, seal

MAX_LINE = 13 + MAX_PAYLOAD

if len(PMK) != 16 or not 1 <= len(PEERS) <= 6 or any(
    len(mac) != 6 or len(lmk) != 16 or len(auth_key) != 32
    for mac, (lmk, auth_key) in PEERS.items()
):
    raise ValueError("Configure the PMK and a distinct LMK and authentication key for each peer")

station = network.WLAN(network.WLAN.IF_STA)
station.active(True)
station.disconnect()
station.config(channel=CHANNEL)
radio = espnow.ESPNow()
radio.active(True)
radio.set_pmk(PMK)
for mac, (lmk, _) in PEERS.items():
    radio.add_peer(mac, lmk=lmk, channel=CHANNEL, encrypt=True)

serial = UART(1, baudrate=115200, tx=Pin(UART_TX), rx=Pin(UART_RX))
addresses = {binascii.hexlify(mac): mac for mac in PEERS}
line = bytearray()
overflow = False

while True:
    # A bounded batch lets both the UART and the radio make progress under load.
    for _ in range(8):
        address, frame = radio.recv(0)
        if not address:
            break
        payload = open_frame(frame, PEERS[address][1], b"up") if address in PEERS and frame else None
        if payload and b"\n" not in payload and b"\t" not in payload:
            serial.write(binascii.hexlify(address) + b"\t" + payload + b"\n")

    for _ in range(min(serial.any(), 512)):
        byte = serial.read(1)
        if byte == b"\n":
            if not overflow:
                address, separator, payload = bytes(line).partition(b"\t")
                if separator and address in addresses and 0 < len(payload) <= MAX_PAYLOAD:
                    peer = addresses[address]
                    try:
                        radio.send(peer, seal(payload, PEERS[peer][1], b"down"), False)
                    except OSError:
                        pass  # Server keeps the delivery pending until the recipient sends an ACK.
            line = bytearray()
            overflow = False
        elif byte and not overflow:
            if len(line) == MAX_LINE:
                overflow = True
            else:
                line.extend(byte)
    time.sleep_ms(5)
