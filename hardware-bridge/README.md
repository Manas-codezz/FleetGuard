# FleetGuard ESP32 gateway

The bridge relays telemetry, heartbeat, and hazard frames between ESP32 vehicle radios and FastAPI. The gateway firmware relays authenticated ESP-NOW frames over UART. The host bridge validates the serial framing, forwards events over HTTP, and returns pending alerts to the gateway. PostgreSQL retains telemetry and accepted event IDs. A hazard remains in the radio outbox until the intended receiver acknowledges it or the warning expires.

## Simulated verification

Apply the Alembic migrations and set `RUN_DATABASE_TESTS=1` with a disposable PostgreSQL database. From `backend/`, run `python -m pytest tests/test_gateway_bridge.py -q`. The test drives the host bridge with two simulated radio peers. To exercise real HTTP as well, run the development API and set `GATEWAY_TEST_BASE_URL` to its origin before running the same test.

## Provision a gateway

Use the API's authenticated [OpenAPI interface](http://localhost:8000/docs) or an HTTP client with the driver's bearer token.

1. Register the gateway with `POST /api/v1/devices` using a unique `device_id` and `device_type: "gateway"`.
2. Register each vehicle radio as `esp32_vehicle_a` or `esp32_vehicle_b` and pair each to a distinct active vehicle owned by the same account. For a software-only run, register `simulated` devices and pair them with saved simulation vehicles.
3. Send `PUT /api/v1/gateway/{gateway_id}/credentials` with `{"nodes":{"<12 lowercase MAC hex digits>":"<device UUID>"}}`. Use the ESP32 station MAC for each radio and the UUID from the device registration response. Repeat the entry for each radio. Save the returned token on the gateway host. Sending this request again rotates the token and replaces the roster.
4. Install the host dependency with `python -m pip install -r hardware-bridge/requirements.txt`. Set `FLEETGUARD_GATEWAY_TOKEN` and run `python hardware-bridge/bridge.py --port COM5 --api http://localhost:8000`, using the actual serial port and API origin. Remote API origins require HTTPS.

## ESP32 firmware and packet format

Copy [main.py](esp32/main.py) and [radio_auth.py](esp32/radio_auth.py) onto the gateway ESP32 running MicroPython with ESP-NOW support. Copy [gateway_config.example.py](esp32/gateway_config.example.py) to a local `gateway_config.py` and fill in the board's UART pins, the common radio channel, and the keys. Use a 16-byte `PMK`. In `PEERS`, map each six-byte MAC address to its own pair of 16-byte LMK and 32-byte frame authentication key. Use provisioned keys on the gateway and each corresponding peer. Set the local UART to 115200 baud. The host connects to the gateway's configured UART. [MicroPython ESP-NOW API](https://docs.micropython.org/en/v1.26.0/library/espnow.html) · [pySerial API](https://pyserial.readthedocs.io/en/latest/pyserial_api.html)

Copy [vehicle_radio.py](esp32/vehicle_radio.py) and [radio_auth.py](esp32/radio_auth.py) onto the vehicle radio. Give `VehicleRadio` the gateway station MAC, matching channel, and the keys for that peer. Synchronize each vehicle clock to UTC before sending frames. Call `heartbeat()` periodically, feed GPS/IMU samples into `telemetry()`, and call `poll(on_alert)` to accept inbound warnings. The alert callback should return true once the warning has been accepted for display or recording. Vehicle code supplies the GPS/IMU readings and the UUID of the saved hazard it wants to share.

Each UART line contains the source or destination MAC as 12 lowercase hex digits, a tab, compact JSON, and a newline. ESP-NOW packets carry a 16-byte directional authentication tag followed by up to 234 bytes of JSON. The gateway firmware verifies and removes the tag before writing an inbound frame to UART.

| JSON packet | Fields in order |
| --- | --- |
| Heartbeat | `["b", event_id, unix_seconds]` |
| Telemetry | `["t", event_id, unix_seconds, lat, lng, speed_kph, heading, ax?, ay?, az?]` |
| Share saved hazard | `["h", event_id, unix_seconds, hazard_uuid]` |
| Receive hazard | `["w", message_id, hazard_uuid, lat, lng, severity, expiry_unix_seconds]` |
| Confirm receipt | `["a", event_id, unix_seconds, message_id]` |

Use UUIDs for event and message IDs. Keep the original event ID and timestamp when retrying the same packet. New events more than 60 seconds old or more than five seconds ahead are rejected. Sending an alert requires fresh gateway telemetry from the sender and a nearby peer. The host polls every two seconds and retries pending warnings after reconnect. The server drops them from the outbox on acknowledgment, resolution, or expiry. The vehicle adapter accepts an unexpired alert once and acknowledges repeats without presenting it again during the same boot.

## Physical bench acceptance

The current topology uses a gateway ESP32 connected to the host over UART and two ESP32 vehicle radios, each with a GPS/IMU source. Record the board models, sensor modules, firmware versions, and serial port assignments before uploading anything. Select the sensor drivers and GPIO assignments for those specific boards. Use `mpremote connect list` to identify the ports. [MicroPython device discovery](https://docs.micropython.org/en/v1.28.0/reference/mpremote.html#connect)

| Check | Pass condition |
| --- | --- |
| GPS and IMU | With the boards on the bench, confirm a real fix from each GPS. Compare the device output with its paired vehicle's latest telemetry at `GET /api/v1/telemetry/vehicle/{vehicle_id}/latest`. The source is `hardware`, the GPS coordinates match, and changing the IMU orientation changes the corresponding recorded acceleration. |
| Device heartbeat | Both vehicle devices report `online` with advancing timestamps at `GET /api/v1/devices/{device_id}/status`. Stop one radio's heartbeats, verify it goes offline after 15 seconds while the other stays online, and confirm it comes back online when heartbeats resume. |
| Hazard and acknowledgment | With both radios nearby and reporting fresh telemetry, share a saved hazard from one radio. Deliberately withhold the receiver's acknowledgment, confirm the alert remains in the outbox, then acknowledge it. Confirm it appears once in the receiving vehicle's V2V history. Repeat in the opposite direction. |
| Disconnect recovery | With an alert still unacknowledged, disconnect the serial link and restore it before the alert expires. Confirm telemetry resumes, the original pending message is retried with the same ID, and acknowledgment clears it without a duplicate. Repeat with an outage that outlasts the alert and confirm it is not delivered after expiry. |

Capture timestamps, message IDs, and pass or fail results for both devices. Physical acceptance stays pending until these checks have been run on the connected boards. The simulated flow exercises protocol handling, server storage, acknowledgment rules, reconnect, and recipient risk updates.
## ESP32 camera snapshots

The host camera publisher relays JPEGs over HTTP independently of the ESP-NOW radio bridge. Fleet Guard stores one preview per paired camera and samples a frame for AI analysis at most every five seconds per camera. The Live Feed shows the last capture time and marks a silent feed disconnected after 15 seconds. Camera hazards appear on the Live Map when a telemetry point from the paired truck is available within the 30 seconds preceding the capture.

### Try the camera feed with a sample clip

1. Start the backend and frontend, apply the latest migrations, and install the AI engine with local YOLO weights as described in the [project run guide](../README.md). Open the signed-in dashboard and start a one-vehicle simulation from **Live Map → map tools and simulation**. Leave it running so the truck has a recent location.
2. Open PowerShell at the repository root. Sign in to the API using the same driver account and enroll a simulated camera for the first vehicle in that simulation.

   ```powershell
   $api = 'http://127.0.0.1:8000'
   $login = Invoke-RestMethod "$api/api/v1/auth/login" -Method Post -ContentType 'application/x-www-form-urlencoded' -Body @{
       username = Read-Host 'Driver email'
       password = Read-Host 'Driver password' -MaskInput
   }
   $headers = @{ Authorization = "Bearer $($login.access_token)" }
   $vehicle = @(Invoke-RestMethod "$api/api/v1/simulation/snapshot" -Headers $headers)[0]
   if (-not $vehicle.vehicle_id) { throw 'Start the vehicle simulation first.' }

   $deviceSuffix = [guid]::NewGuid().ToString('N')
   $camera = Invoke-RestMethod "$api/api/v1/devices" -Method Post -Headers $headers -ContentType 'application/json' -Body (@{
       device_id = "cam-$deviceSuffix"
       device_type = 'esp32_cam'
       vehicle_id = $vehicle.vehicle_id
       configuration = @{ simulated_camera = $true }
   } | ConvertTo-Json)
   $gateway = Invoke-RestMethod "$api/api/v1/devices" -Method Post -Headers $headers -ContentType 'application/json' -Body (@{
       device_id = "cam-gateway-$deviceSuffix"
       device_type = 'gateway'
   } | ConvertTo-Json)
   $mac = '020000000101'
   $nodes = @{}
   $nodes[$mac] = $camera.id
   $credential = Invoke-RestMethod "$api/api/v1/gateway/$($gateway.id)/credentials" -Method Put -Headers $headers -ContentType 'application/json' -Body (@{
       nodes = $nodes
   } | ConvertTo-Json)
   $env:FLEETGUARD_CAMERA_TOKEN = $credential.token
   ```

3. With the backend virtual environment active, run the publisher with a path to a video clip. A still JPEG also works with `--jpeg`.

   ```powershell
   python hardware-bridge/camera_publish.py --api $api --mac $mac --video path/to/sample.avi
   ```

4. Open **Live Feed → Paired vehicle cameras**. Verify the simulated label, the changing capture time and the latest frame. Open **Saved detection history** and **Live Map** to find any qualifying detections and geolocated hazards. Stop the publisher, wait for **Disconnected**, and start it again to recover the feed.

Keep the gateway token on the publisher host. Provisioning credentials again rotates the gateway token and replaces its enrolled-address list. Use a separate gateway registration for the camera if the existing gateway is already handling radios.

### Connect a physical ESP32-CAM

1. Load Espressif’s CameraWebServer example for your board model, choose a JPEG resolution at or below 1920 pixels on the longest side, and connect it to a private network shared with the gateway host. The example serves the latest JPEG through its snapshot route. [CameraWebServer example](https://github.com/espressif/arduino-esp32/tree/master/libraries/ESP32/examples/Camera/CameraWebServer) · [Snapshot route](https://github.com/espressif/arduino-esp32/blob/master/libraries/ESP32/examples/Camera/CameraWebServer/app_httpd.cpp#L3088)
2. Repeat camera enrollment with the real station MAC and your registered truck UUID. Set `simulated_camera` to `false` and make sure the truck is publishing GPS telemetry.
3. Point the host publisher at the board’s snapshot URL. Keep the snapshot server on the private network. For a remote Fleet Guard API, use its HTTPS address.

   ```powershell
   python hardware-bridge/camera_publish.py --api $api --mac $mac --snapshot-url "http://ESP32_CAMERA_IP/capture"
   ```

4. Run the same live, disconnect, and reconnect checks. Unplug the camera or disconnect its Wi-Fi to confirm the host resumes fetching JPEGs when it returns.
