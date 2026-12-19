# Fleet Guard product implementation plan

Use a read-only demo when someone opens the app before signing in. Label generated data as demo data wherever it is shown. Keep account records, software simulation, and hardware telemetry distinguishable in the UI and API.

## 1. Brand and first-run experience

- Apply the Fleet Guard name and a shared logo to the landing page, workspace, browser title, and favicon.
- Show a demo fleet, chart history, and current metrics immediately on the overview. Update the metrics from a predictable demo clock with pause controls. The clock must not issue API writes.
- Show eight fictional registered trucks with vehicle, driver, corridor, payload, and maintenance details. Keep the roster read-only and separate from account-owned registrations.
- Verify dashboard and fleet pages while signed out and verify that signing in exposes the account's actual records.

## 2. Demo coverage across operational pages

- Extend the demo data to Live Map, Live Feed, Speed Intelligence, Risk Assessment, driver messages, notifications, analytics, infrastructure, and authority views. Include a realistic example or a clearly explained empty state for every functional field.
- Use shared truck IDs, corridor positions, and event timestamps so a hazard follows the same sequence across views. Drive changing positions, speeds, detection counts, and messages from one clock. Pause updates when hidden and respect reduced-motion preferences for visual transitions.
- Add a way to replay or leave the demo. Link between matching demo records and verify that sample actions cannot change live data.

## 3. Driver text messages

- Keep safety broadcasts and ordinary text messages distinct. Add authenticated text threads between paired drivers or dispatcher-managed vehicles, with timestamps, unread status, delivery states, and history.
- Validate recipients and message length, restrict access to thread participants, and deduplicate retried sends. Exercise sender and receiver with two accounts, including offline and reconnect cases.

## 4. ESP32 camera live feed

- Use the paired device registry to associate the camera with a truck. Add an authenticated gateway camera transport that sends bounded, timestamped JPEG frames with device and capture IDs. Keep video transport separate from ESP-NOW hazard alert packets.
- Run a simulated camera publisher against the same ingestion endpoint. Display feed state, last frame time, and disconnect status. Feed sampled frames into the existing camera detection and hazard lifecycle.
- Test that a simulated camera reconnects, attaches detections to its truck, and updates the Live Feed and map. Run the physical ESP32 camera test after the board and camera module are available.

## 5. Profile overhaul and final verification

- Organize profile into account details, workspace preferences, and session settings. Use persisted account data where supported and give each save clear progress, validation, and confirmation.
- Test the signed-out demo, a newly registered account, and a populated account in mobile and desktop layouts. Rerun the full simulated telemetry, camera, V2V, and risk journey before hardware acceptance.
