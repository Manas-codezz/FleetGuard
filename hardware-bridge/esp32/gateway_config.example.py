"""Copy to gateway_config.py and fill in the settings for the bench hardware."""

CHANNEL = 1

# GPIO numbers for the gateway's UART1 on the specific board in use.
UART_TX = None
UART_RX = None

# Set a 16-byte primary master key. Keep the filled configuration local.
PMK = b""

# Map each six-byte station MAC to its (16-byte LMK, 32-byte frame authentication key).
PEERS = {}
