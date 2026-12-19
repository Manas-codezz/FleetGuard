# FleetGuard project report and build plan

This report reviews commit `189fa0d` on `main` in the FleetGuard repository. The README and architecture call the platform ROADGUARD 360. It is intended to connect driver speed advisories, camera-based hazard detection, fleet monitoring, authority workflows, and vehicle-to-vehicle communication on one platform.

## Where the project stands

FleetGuard has a substantial prototype. It includes a Next.js landing site and dashboard, versioned FastAPI routes, PostgreSQL migrations and seed data, a speed recommendation engine, a computer vision pipeline, and a first pass at authority tools. The missing milestone is a running, testable workflow that connects those pieces. The first implementation priority is to bring up the stack and prove that simulated vehicle telemetry reaches a dashboard and produces a persisted speed recommendation. That gives the hazard, authority, risk, and V2V work a shared baseline.

The [README](../README.md) still marks Build 1 as next. The [project context](PROJECT_CONTEXT.md) and [master status](MASTER_PROJECT_STATUS.md) describe Builds 1–3 as complete and give conflicting Build 4 statuses. The checked-in code shows much of the Build 4 interface and backend logic already exists, while Builds 1–3 still have integration gaps. The table uses the code as evidence of implementation and reserves runtime sign-off for tested user flows.

| Area | What is in the repository | What remains |
| --- | --- | --- |
| Build 0 · Platform setup | Next.js and FastAPI projects, environment examples, request logging and error handling, PostgreSQL and Redis Compose services, two Alembic revisions, and seed data. | Fix startup and image builds, reconcile ORM models and migrations, document fresh setup, and automate verification. |
| Build 1 · Identity and dashboard | JWT register/login/refresh/profile APIs, admin user endpoints, dashboard shell and landing page. Vehicle CRUD, telemetry ingestion/history and simulator APIs exist. | Build the browser sign-in/session/profile flows, scope vehicle and fleet access, connect overview and fleet screens, implement vehicle management UI and settings, and deliver real-time events. |
| Build 2 · Speed intelligence | Rule-based advisory engine with curve, weather, visibility, road-condition and other factors, OpenWeatherMap adapter with simulation fallback, road geometry seed data, recommendation/history/violations and segment profile endpoints. | Fix advisory data lookups, wire the driver view to live telemetry and history, label stale and simulated inputs, and validate the advisory logic. Traffic is currently passed as `free_flow`. |
| Build 3 · Camera detection and hazards | YOLO/OpenCV detector, preprocessing and video-source adapters, hazard classification and severity logic, model registry and evaluation utilities. Detection list/detail/create and statistics routes, a simulated-camera WebSocket path, and a hazard UI are present. | Package and run the AI worker, add session and source management, stream annotated frames, persist detections and geolocated hazards, complete the hazard lifecycle API, and validate supported classes. |
| Build 4 · Road intelligence | Leaflet map and hotspot UI, grid and segment hotspot engine and APIs, infrastructure and authority models/services/routes, creation and status controls, road analytics queries, and an infrastructure CSV attempt. | Repair transport contracts, finish authenticated assignment and action workflows, connect analytics, add true map clustering and risk heatmap, and verify exports and data quality. |
| Build 5 · Risk, alerts and V2V | Shared risk, V2V and device schemas, V2V/device tables, API route stubs, and demo risk and V2V dashboards. A reusable browser WebSocket helper exists. | Build risk fusion and history, actionable driver alerts, device registry and messaging, V2V simulation, ESP32 gateway integration, operational monitoring, and release verification. |

### Dashboard inventory

| Screen | Current data and behavior |
| --- | --- |
| Overview, Fleet, Speed, Risk, V2V, Analytics | In-file demo records or KPIs. Filtering, chart switching, and selection in several views work against those records. |
| Live Map | Calls vehicle, hazard and road APIs and polls every 30 seconds. Vehicle speed and heading and segment risk are generated in the browser. The heatmap layer currently draws nothing. |
| Hazard Detection | Calls hazard and detection APIs. The hazard list endpoint returns an empty page and the hazard detail and mutation endpoints return 501. The screen has no end-to-end camera session controls. |
| Hotspots | Calls grid, segment and statistics APIs. The UI includes map overlays, score and severity details, and filters. The hotspot route exists but is missing from the main sidebar. |
| Infrastructure Reports | Has report forms, filters, list/detail, status controls and CSV export code. The client targets the wrong route family, the create form supplies a demo actor, and Create Action currently closes the dialog. |
| Authority | Has action forms, list/detail/status controls and statistics calls. The create form supplies a demo actor, and Create Report currently closes the dialog. |
| Profile and Settings | Dashboard links exist. The corresponding pages are absent. |

Sources for the inventory are the [dashboard routes](../frontend/app/dashboard), [dashboard map components](../frontend/components/dashboard), [API client](../frontend/services/api.ts), and [backend router](../backend/app/api/v1/router.py).

## Findings that determine the build order

1. **The documented setup has visible startup blockers.** Compose builds the backend from the repository root, but the Dockerfile copies `requirements.txt` and `pyproject.toml` as root files. They live under `backend/`. Compose starts `backend.app.main` while Python modules import `app.*` and its configured Python paths omit `/app/backend`. The database module imports model classes before defining `Base`, and those models import `Base` back from that module. Several declarative models also map a Python attribute named `metadata`, which conflicts with SQLAlchemy’s declarative base attribute. The frontend image copies a missing `public/` directory. Compose uses the production image with a development command and bind mount. [Compose](../docker-compose.yml) · [Backend Dockerfile](../backend/Dockerfile) · [Database module](../backend/app/core/database.py) · [Frontend Dockerfile](../frontend/Dockerfile)
2. **Database setup has two competing paths.** The README runs Alembic from `backend/`, while `script_location` is relative to the repository root. The API also attempts development table creation at startup, and the Compose service has no explicit migration or seed step. The readiness query passes a plain SQL string to SQLAlchemy’s async `execute`. Compare migration columns, foreign keys, nullability and defaults with each mapped class before creating a corrective revision. Preserve the database column name `metadata` while renaming the mapped Python attribute. [Alembic config](../backend/alembic.ini) · [Migrations](../database/migrations/versions) · [Database module](../backend/app/core/database.py)
3. **The frontend rejects successful responses from several routes.** Its Axios wrapper expects `success` and `data`, while endpoints including vehicles, infrastructure, authority and AI detection return direct Pydantic payloads. URLs differ for infrastructure reports and vehicle speed history, among others. Service factories used directly as FastAPI dependencies for infrastructure, authority and AI take `AsyncSession` without a database dependency binding. Validate routing and OpenAPI generation before debugging individual screens. [API client](../frontend/services/api.ts) · [API routes](../backend/app/api/v1/routes) · [Services](../backend/app/services)
4. **The core safety data path breaks between modules.** Speed and road-condition lookups import hazard and infrastructure classes from the road model module even though those classes live in their own files. AI detection creation can generate hazards, but the service uses `0.0, 0.0` as a location placeholder, and the simulated video stream has no detection-persistence callback. The app has no general `/ws` backend to match the browser’s event client. [Speed engine](../backend/app/engines/speed_engine.py) · [Road conditions](../backend/app/integrations/road_condition.py) · [AI service](../backend/app/services/ai_detection_service.py) · [AI routes](../backend/app/api/v1/routes/ai_detection.py)

## Step-by-step implementation plan

### 1. Make the repository reproducible

1. Correct container copy paths, the canonical backend import path, development versus production image targets, and health checks. Make Python 3.11 in the backend image the initial verification baseline and use the frontend lockfile for installs.
2. Move or define the declarative base before importing models, resolve reserved attribute names, bind the database session in service dependencies, and verify that all routes register. Use a single documented Alembic entry point and remove schema creation from normal API startup once migration startup is in place.
3. Compare models to migrations, add forward migrations for differences, and verify an empty database plus an upgrade from the existing head. Make seed data repeatable and provide a demo fixture and a way to reset it.
4. Add CI for imports, OpenAPI generation, frontend type-check/lint/build, backend tests, and migration/application smoke tests against PostgreSQL and Redis. Run both development and production image builds.

**Done when** a fresh checkout can start, migrate, seed, pass readiness and serve the landing page and API docs using the documented procedure.

### 2. Make the core dashboard use real platform data

1. Compare the generated OpenAPI contract with the client and shared types. Align paths, payload envelopes, pagination, field casing, date filters and error handling. Preserve existing callers during any contract migration and update documentation alongside the code.
2. Build the sign-in, session renewal, sign-out and profile experience. Apply driver ownership, fleet membership, authority and admin permissions on the server and reflect them in navigation. Use the authenticated identity for report and action creation. Add basic admin user/role controls and make profile/settings links work. Scope emergency responder access within the authority workflow unless a separate role is agreed.
3. Connect vehicle list/detail and create/edit/deactivate controls. Use telemetry for status, position, heading and speed. Replace overview and fleet fixtures with API-derived counts and current alerts. Show empty, loading, disconnected and stale-data states.
4. Extend the manual simulator tick into repeatable route scenarios, then add a controlled live demo runner with start, pause and reset. Verify data source flags on simulated telemetry, hazards and later V2V messages. Add the authenticated event endpoint and reuse the browser client for telemetry and status with reconnect and resubscription.

**Done when** a signed-in driver or fleet operator can see their own vehicle move on the map with speed and heading from simulation telemetry, and access tests verify user and fleet boundaries.

### 3. Complete driver speed and weather advisories

1. Fix hazard and infrastructure lookups, then verify road-segment matching using seeded geometry, direction and nearby competing segments. Document fallback behavior for unknown segments or missing curvature. Keep traffic input explicitly marked as unavailable or simulated until a provider is integrated.
2. Reuse the speed engine to calculate and persist advisories from current telemetry and publish speed warnings. Connect the driver page to current, posted and advisory speeds, factor explanations, curve/weather/visibility warnings, history, and violation filters.
3. Test curve and posted-limit bounds, poor visibility, adverse weather, weather-provider failure, stale telemetry, active hazards, and no matching segment. Carry source and age through to the UI and use consistent units throughout.

**Done when** changing a simulated condition changes the advisory, produces a traceable explanation and can be replayed from saved history.

### 4. Complete camera detection and the shared hazard lifecycle

1. Fix the AI package layout and verify `ai_engine` imports in a clean image. Start with a known prerecorded clip and pinned model weights, then enable webcam and configured RTSP/MJPEG inputs. Connect camera registration and permissions before accepting device-provided streams.
2. Add session start/stop/status and a viewer with annotated frames, class, confidence and detection history. Separate frame sending from control-message reads so the stream can start without waiting for input. Feed detections from the pipeline into persistent storage and clean up on stop, disconnect or failure.
3. Associate detections with timestamped vehicle telemetry or configured camera coordinates. Preserve source, confidence and location quality. Deduplicate repeated detections and keep unlocated events out of maps and proximity alerts until geolocation is available.
4. Implement database-backed hazard list, detail, create, update, acknowledge, resolve and expiry. Support manual, simulated and AI sources, with type, severity, status, time and geographic filters. Publish changes to the map and driver alerts, and expose active hazards to speed and hotspot calculations.
5. Verify accuracy, false alarms and inference latency against representative clips. The initial classes are COCO-based vehicles, road users, animals and supported obstacles. Keep potholes and cracks in manual infrastructure reporting until a dedicated model is trained and validated.

**Done when** a known clip creates a saved detection and a correctly linked hazard, and acknowledgment or resolution is visible in the API, map and driver view.

### 5. Finish the authority and road intelligence workflows

1. Reuse the existing hotspot engine and Leaflet layers. Add hazard marker clustering and a heatmap based on persisted events or risk scores. Connect time, severity, class and geography filters. Label calculated locations as potential hotspots. Import any official blackspot designation as a separate sourced dataset if one is provided.
2. Finish reporting for potholes, damaged signs, missing reflectors, broken lighting, damaged barriers, poor road markings and dangerous curves. Verify the existing blocked drainage, eroded shoulder and other categories too. Connect evidence, geographic search and a map or segment selector to the existing report form.
3. Enforce Reported → Verified → Assigned → In Progress → Resolved, with a documented rejection path, actor, timestamps, assignee and resolution notes. Add action creation from a report, cross-links back to the report, and approval/status tracking. Handle concurrent updates and maintain an audit trail.
4. Wire the analytics screen to road and authority queries. Add filters, hazard trends, risk evolution when risk history is available, resolution times and action backlog. Replace the CSV form’s 10,000-row page request with a bounded export that covers the complete filtered result. The list route caps page size at 100. Define the trip, compliance and driver KPIs before deriving them from real records.

**Done when** an authority user can inspect a hotspot, file and verify a report, assign and complete a linked action, resolve the issue and see the resulting change in the dashboard and export.

### 6. Deliver unified risk and prioritized driver alerts

1. Implement and document a single Safe/Caution/Warning/Danger scoring method. Combine advisory speed deviation, road geometry and surface, weather, visibility, relevant active hazards, and V2V input as it becomes available. Record contributing factors, freshness and uncertainty, and define defaults for missing or expired inputs.
2. Add persisted assessment history and wire the risk and overview screens to it. Trigger reassessment on changes in telemetry or relevant external events. Normalize severity and location formats across modules so decisions can be explained consistently.
3. Build the alert queue for speed, hazards, weather and nearby vehicles. Prioritize by severity, direction, distance and recency. Add deduplication, cooldown, acknowledgment and expiry. Use a concise driver display with current and advisory speed, the most relevant alert, and distance/direction when known. Add optional audio and haptic output where the target device supports it.

**Done when** a repeatable scenario produces an explainable risk score, one relevant alert, and a matching history entry, with tests for overlapping warnings, stale inputs and reconnects.

### 7. Build V2V and the hardware bridge in two stages

1. **Software first.** Implement device registration/configuration, vehicle pairing, heartbeats and status on the existing device contracts. Implement V2V ingest, broadcast and history using the existing tables and schemas. Carry sender, timestamp, position, heading, speed and event type. Validate sender identity, priority and TTL, suppress duplicates, and scope delivery to relevant nearby vehicles. Connect the V2V dashboard to message and device data and feed applicable messages into risk and alerts.
2. **Hardware after the simulator.** Add the `hardware-bridge` gateway and adapter for two ESP32 vehicle units exchanging ESP-NOW messages, with the gateway relaying accepted messages to FastAPI. Bench-test GPS/IMU telemetry, gateway reconnect, expired messages and delayed or dropped packets. Add ESP32-CAM through the verified camera source path. Roadside sensors and C-V2X interoperability remain follow-on work in the architecture.

**Done when** two simulated vehicles exchange a hazard warning end to end. Hardware sign-off additionally requires the same workflow on two physical units and a gateway under controlled conditions.

### 8. Verify and stage the integrated platform

1. Automate the full scenario from driver sign-in and telemetry ingestion through speed advisory, camera/manual hazard, risk alert, simulated V2V delivery, authority action and resolution. Test failures and recovery, including camera loss, reconnects, duplicate messages, permission boundaries and upgrades from existing data.
2. Establish throughput and latency budgets for telemetry, video, alert delivery and map queries. Measure a representative load and fix observed bottlenecks. Add monitoring for readiness, queues, device/gateway heartbeats, stream health, API errors and alert latency.
3. Prepare staging with deployed migrations, deployment secrets, backups and a tested restore, retention for GPS/video/event data, and a release runbook. Refresh README, API contracts, status and Build 4/5 reports using actual verification evidence. Review advisory thresholds and field-trial criteria with the project owners before vehicle deployment.

**Done when** staging passes the integrated scenario and recovery checks with source labels intact. Hardware acceptance is tracked against the separate bench test in Step 7.

## Verification and scope decisions for this report

- Docker Compose parsed with `.env.example`. It reported an obsolete `version` key. The Docker daemon was unavailable, so image builds, migrations and live endpoints were unverified. The installed Python was 3.14, and the checkout had neither a backend virtual environment nor frontend dependencies installed.
- All 69 Python source files passed AST parsing in the available interpreter. This checks syntax. Imports, ORM mappings, inference, frontend compilation and browser workflows still need execution. The tracked tree has no test suites or CI workflows even though test tooling and older verification checklists are present.
- The proposed order prioritizes a repeatable simulation. It defers physical acceptance until hardware is available, uses current driver/authority/admin roles as the starting policy, and adds fleet scoping because the project identifies fleet operators as users. For production scope, confirm the fleet organization model, supported cameras and test hardware, target deployment environment and road-data sources before committing to hardware or field validation milestones.

Planning references include the [project context](PROJECT_CONTEXT.md), [system architecture](architecture/SYSTEM_ARCHITECTURE.md), [database design](architecture/DATABASE_DESIGN.md), [shared contracts](architecture/SHARED_DATA_CONTRACTS.md), [API standards](api/API_STANDARDS.md) and [build completion reports](build-reports).
