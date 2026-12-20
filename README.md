# Fleet Guard

**AI-Powered Intelligent Road Safety and Predictive Hazard Management Platform**

[![License](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Next.js](https://img.shields.io/badge/Next.js-16-black)](https://nextjs.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.110-green)](https://fastapi.tiangolo.com/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-blue)](https://www.postgresql.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-blue)](https://www.typescriptlang.org/)
[![Python](https://img.shields.io/badge/Python-3.11+-yellow)](https://www.python.org/)

---

## 🎯 Project Vision

Fleet Guard is a hybrid hardware-software road safety ecosystem designed to reduce accidents on rural roads and high-speed highways through:

- **Predictive Speed Intelligence** - Context-aware safe speed recommendations
- **AI Hazard Detection** - Real-time computer vision for road hazards
- **Vehicle-to-Vehicle Communication** - Direct safety messaging between vehicles
- **Road Intelligence Dashboard** - Authority tools for infrastructure management

---

## 📖 IMPORTANT: Read First

**All developers and AI agents MUST read `docs/PROJECT_CONTEXT.md` before starting any work.**

This document contains:
- Complete project overview and system modules
- Five-build development roadmap
- Technical architecture and shared standards
- Integration rules and hardware boundaries
- Master Agent responsibilities

---

## 🏗️ Architecture Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                      Fleet Guard PLATFORM                     │
├─────────────────────────────────────────────────────────────────┤
│  Frontend (Next.js 16)     │  Backend (FastAPI)                │
│  ├── Driver Dashboard      │  ├── Core Services                │
│  ├── Authority Dashboard   │  ├── Speed Engine                 │
│  └── Fleet Dashboard       │  ├── Risk Engine                  │
│                            │  ├── AI Detection                 │
│                            │  └── V2V Gateway                  │
├─────────────────────────────────────────────────────────────────┤
│  Database (PostgreSQL)  │  Cache (Redis)  │  AI Engine (YOLO)  │
└─────────────────────────────────────────────────────────────────┘
```

---

## Run FleetGuard locally

Use Docker Compose for the quickest setup. The development simulation works without model weights or ESP32 hardware. Set up camera analysis separately if you want to test the video-to-hazard flow.

### Replay the eight-truck hackathon demo

**Judges can [open the public Fleet Guard demo on Vercel](https://fleetguard-demo.vercel.app/) in any modern browser.** The hosted dashboard uses eight fictional trucks and requires no installation or account. The [original public replay](https://fleetguard-hackathon.vigilanteucalyptus8.chatgpt.site/dashboard/) is still available.

Select **Replay from start**. The same eight fictional trucks update every five seconds in a 90-second loop. **Pause demo** freezes the current scene while you move between pages. The timeline and scene buttons pause playback at the chosen point.

1. At **0:00 Start**, check the eight-truck roster and see the stopped vehicle on **Live Map**.
2. At **0:20 Debris**, select **DEMO-002** and compare its speed and advisory in **Speed Intelligence**. Open **Live Feed**, **Driver Messages**, **Notifications**, and **Risk Assessment** to follow the same incident.
3. At **0:45 Pedestrian**, follow the new detection on the Bhopal–Obedullaganj corridor. At **1:20 All clear**, the map has no active demo hazards and the cleared events remain in the demo history until the next replay.

### Build or run the demo locally

From the repository root, run:

```bash
cd frontend
npm ci
npm run dev
```

Open the [local dashboard](http://localhost:3000/dashboard) while signed out. To build the hosted edition, run `npm run build:demo` from `frontend/` after installing dependencies. Publish the generated `frontend/out/` folder on a static host that serves directory index pages, then open `/dashboard/`.

To update the public Vercel deployment, build the hosted edition first. From the repository root, stage only the exported files and the demo configuration outside the checkout, then deploy to the `fleetguard-demo` project.

```bash
demo_dir=$(mktemp -d)
cp -R frontend/out/. "$demo_dir/"
cp deploy/vercel-demo.json "$demo_dir/vercel.json"
(cd "$demo_dir" && npx --yes vercel@69.6.0 deploy --project fleetguard-demo --scope prakhyat-patils-projects --prod --archive=tgz --yes)
```

Use the [signed-in Fleet Guard app](https://fleetguard-hackathon.vercel.app/dashboard/) for saved telemetry, camera analysis, and registered devices. The full-stack instructions below cover running that app locally. See the [product implementation plan](docs/FLEET_GUARD_PRODUCT_PLAN.md).

### Option A · Docker Compose

1. Install and start Docker Desktop, or start Docker Engine with the Compose plugin. Clone the repository and enter its root.

   ```bash
   git clone https://github.com/Manas-codezz/FleetGuard.git
   cd FleetGuard
   ```

2. Build and start PostgreSQL, Redis, FastAPI, and Next.js from the repository root. Compose supplies the development connection settings, and the backend runs Alembic migrations on startup.

   ```bash
   docker compose up --build -d
   docker compose ps
   ```

3. Open the [API readiness endpoint](http://localhost:8000/ready) and wait for `"ready": true`. Then open the [FleetGuard dashboard](http://localhost:3000/dashboard). The [interactive API docs](http://localhost:8000/docs) are also available.

   If readiness fails, inspect the logs from the repository root.

   ```bash
   docker compose logs --tail=100 db backend frontend
   ```

4. Optionally load the sample roads and posted speed limits. The simulator has a built-in route if you skip this step.

   ```bash
   docker compose exec backend python -m database.seed.seed
   ```

5. Stop the stack when finished. This command keeps the database volume and saved records.

   ```bash
   docker compose down
   ```

The development stack uses host ports `3000`, `8000`, `5432`, and `6379`. If a port is already in use, stop the conflicting service or adjust the published port and any matching local API or database URLs.

### Deploy the signed-in app

Use a Linux host with Docker Compose and a hostname that points to that host. The production stack serves the dashboard and API through the same HTTPS origin and keeps PostgreSQL on the private container network. Keep the judge-facing static site on its existing URL.

1. Clone the repository on the host and copy `.env.production.example` to `.env.production`. Set `FLEETGUARD_SITE` to the hostname and `FLEETGUARD_ORIGIN` to its full HTTPS URL. Generate two independent values with `openssl rand -hex 32`. Put one in `FLEETGUARD_SECRET_KEY` and the other in `FLEETGUARD_DB_PASSWORD`. Keep `.env.production` private and retain it across deploys.
2. Allow inbound TCP ports 80 and 443 for the gateway. Start the stack from the repository root.

   ```bash
   docker compose --env-file .env.production -f compose.production.yml up --build -d
   docker compose --env-file .env.production -f compose.production.yml ps
   ```

3. Open `https://<your-hostname>/ready` and check that `ready` is true. Open `/dashboard/`, create a driver account, and follow **Run your first simulation**. The API applies migrations before it starts serving requests. `FLEETGUARD_ENABLE_SIMULATION=true` enables the signed-in simulator for this deployment.
4. To enable camera inference, place the trusted YOLO weights in the host directory specified by `FLEETGUARD_MODELS_DIR`, then set `FLEETGUARD_MODEL_PATH` to the file inside `/models`. Recreate the backend after changing those settings.

The deployment keeps simulator state, signed-out access token revocations, and saved history in PostgreSQL. Back up PostgreSQL before upgrades. A regular `docker compose down` preserves the database and certificate volumes.

[Caddy automatic HTTPS documentation](https://caddyserver.com/docs/automatic-https)

### Deploy the signed-in app on Vercel

Open the [hosted Fleet Guard dashboard](https://fleetguard-hackathon.vercel.app/dashboard/) to create a driver account and run the signed-in simulation.

`vercel.json` routes the Next.js dashboard and the FastAPI container through one hostname. The container includes the CPU detector and pinned YOLOv8n weights. The separate public replay can continue running independently.

1. Create or link a Vercel project at the repository root. Connect a managed PostgreSQL database such as Neon to its Production environment.
2. Set `ENVIRONMENT=production`, `DEBUG=false`, `ALLOW_HOSTED_SIMULATION=true`, `PORT=8000`, and `CORS_ORIGINS` to the exact public HTTPS origin. Add `SECRET_KEY` as a secret with a unique value and `DATABASE_URL` as a secret with the direct PostgreSQL connection URL. Use the `postgresql+asyncpg://` scheme and `?ssl=verify-full` for Neon. The backend image uses the system CA bundle.
3. Apply migrations once before deploying or upgrading the app. Export the target `DATABASE_URL` in your shell, then build and run the migration container without printing credentials.

   ```bash
   docker build --target vercel -f backend/Dockerfile -t fleetguard-vercel .
   docker run --rm --env DATABASE_URL fleetguard-vercel alembic -c backend/alembic.ini upgrade head
   ```

4. The [production workflow](.github/workflows/vercel-production.yml) deploys each push to `main` using a short-lived Vercel token. The Vercel CLI OIDC policy scopes deployment access to this workflow, repository, branch, and project. If a change includes a database migration, apply it before pushing that change to `main`.
5. Check the **Deploy Fleet Guard to Vercel** run in GitHub Actions for the commit and deployment URL. The run checks `/ready`. To exercise the app, open `/dashboard/`, create a driver account, and follow **Run your first simulation**. Use a short camera clip smaller than 4 MB to leave room for the multipart upload headers within Vercel's request limit.

[Vercel Services](https://vercel.com/docs/services) · [Postgres on Vercel](https://vercel.com/docs/postgres) · [Vercel Functions limits](https://vercel.com/docs/functions/limitations)

### Option B · Run the backend and frontend directly

Install Python 3.11 and Node.js 20.9 or later. Clone the repository as shown above. Start PostgreSQL 16 and Redis 7. If you have Docker, run only the data services from the repository root.

```bash
docker compose up -d db redis
```

With native PostgreSQL, create a development database and user, then set `DATABASE_URL` and `REDIS_URL` in `backend/.env` to match your services. The example file matches the Compose data services.

1. In the first terminal, enter `backend/`, create a virtual environment, and copy the backend environment template.

   **macOS or Linux**

   ```bash
   cd backend
   python3.11 -m venv .venv
   source .venv/bin/activate
   cp ../.env.example .env
   ```

   **Windows PowerShell**

   ```powershell
   cd backend
   py -3.11 -m venv .venv
   .\.venv\Scripts\Activate.ps1
   Copy-Item ../.env.example .env
   ```

2. In the same terminal, install dependencies, migrate the database, and start the backend. Keep this terminal open.

   ```bash
   python -m pip install -r requirements.txt
   python -m alembic upgrade head
   python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
   ```

3. In a second terminal opened at the repository root, enter `frontend/` and copy its own environment template. Use `Copy-Item .env.example .env.local` for the copy step in PowerShell.

   ```bash
   cd frontend
   cp .env.example .env.local
   npm ci
   npm run dev
   ```

4. Check the [API readiness endpoint](http://localhost:8000/ready), then open the [FleetGuard dashboard](http://localhost:3000/dashboard).

### Run your first simulation

1. Open [Simulation Operations](http://localhost:3000/dashboard/map/operations). Select **Sign in** on the demo banner, then register a driver or sign in with an existing account.
2. Select **Start simulation**. Keep a simulation view open to advance playback. Click a vehicle on the map or use **Select vehicle** to see its current speed and saved advisory.
3. Open [Speed Intelligence](http://localhost:3000/dashboard/speed) to see speed warnings and saved violations. Open [Risk Assessment](http://localhost:3000/dashboard/risk) to see the score breakdown and driver alert history.
4. To try a two-vehicle run, stop the current simulation and open [V2V Operations](http://localhost:3000/dashboard/v2v/operations). Select **Start two-vehicle simulation**. Use the position shown for **SIM-001** when analyzing a sample clip so the saved hazard is within sharing range.
5. Back in V2V Operations, select **SIM-001**, choose the saved hazard, and select **Share hazard**. Switch to **SIM-002** to verify the **Live Inbox** and **Message History**. Select SIM-002 in Risk Assessment to see the received hazard’s effect on its score. **Stop simulation** pauses playback and keeps saved history.

### Enable camera analysis

1. Download trusted [YOLOv8n weights](https://github.com/ultralytics/assets/releases/tag/v8.2.0) and save them as `backend/yolov8n.pt`.

   **Local backend.** From the repository root with the backend virtual environment active, run `python -m pip install -e ./ai-engine`. In `backend/.env`, set `YOLO_MODEL_PATH=yolov8n.pt`, then restart the backend from `backend/`.

   **Docker backend.** Create `.cache/compose.camera.yml` in the repository root with these contents. The backend directory is already mounted in the container.

   ```yaml
   services:
     backend:
       environment:
         YOLO_MODEL_PATH: /app/backend/yolov8n.pt
   ```

   Apply the override from the repository root.

   ```bash
   docker compose -f docker-compose.yml -f .cache/compose.camera.yml up -d backend
   ```

2. Sign in and start a simulation at least once so the account has a vehicle. Open [Live Feed](http://localhost:3000/dashboard/hazards) and select a local video such as [OpenCV’s sample clip](https://github.com/opencv/opencv/blob/4.x/samples/data/vtest.avi). The upload accepts MP4, MOV, or AVI files up to 25 MiB.
3. Select the camera vehicle, enter the latitude and longitude for the clip, and select **Analyze video**. Review the saved detections and open [Simulation Operations](http://localhost:3000/dashboard/map/operations) to see, acknowledge, or resolve the hazard.

The simulator is available in development with `SIMULATION_ENABLED=true`. Seed the database to use the supplied road segments and posted speed limits. When the seed data is absent, the simulator uses its built-in demonstration route and the speed engine’s default limit. The playback state is local to one API process. Telemetry and advisories are stored in PostgreSQL.

Open [Speed Intelligence](http://localhost:3000/dashboard/speed) to start or stop the same simulation, select a vehicle, and compare its speed with the saved advisory. A live warning appears when speed exceeds the advisory. Violation history shows the latest 20 saved samples above the advisory for the selected vehicle and time range. Saved readings and history remain available after stopping the simulation.

Open [Risk Assessment](http://localhost:3000/dashboard/risk) to see the live score and its contributing factors. Current speed contributes up to 45 points, reaching the cap at 40 km/h above the saved advisory. Violation samples from the past five minutes contribute 3 points each, up to 15. The highest severity of any open camera hazard within 500 m contributes 10, 20, 30, or 40 points for low through critical severity. Acknowledged hazards keep contributing until resolution or expiration.

Apply the latest migration to enable **Assessment History** and **Driver Alert History**. FleetGuard saves a snapshot on new telemetry or a relevant change in risk inputs. A rising score can raise an alert for a new speeding episode, a worsening speed deviation that raises the risk level, or a stronger nearby camera hazard. Repeat alerts during a speeding episode have a 60-second cooldown. Receiving a relevant V2V hazard can also raise an alert. When several qualify at once, a received V2V warning takes priority, followed by a camera hazard and then speeding. The dashboard shows a relevant alert for up to 60 seconds and keeps the saved alert in history after it expires. New alerts require telemetry from the last 60 seconds.

### Share a hazard between simulated vehicles

1. Apply the latest migration. Sign in on [V2V Communication](http://localhost:3000/dashboard/v2v/operations) and select **Start two-vehicle simulation**. If another simulation is running, stop it first.
2. Use an existing open hazard within 500 m of the sender, or analyze a camera clip in **Live Feed** using the position shown on the V2V dashboard.
3. Select **SIM-001**, choose the saved hazard, and select **Share hazard**. Switch to **SIM-002** to see the received alert in the **Live Inbox** and **Message History**.

Each share reaches vehicles within 500 m in the same simulation run whose telemetry is no more than 30 seconds old. A sender delivers a given hazard to each recipient once. The live alert lasts up to 60 seconds and clears earlier if the hazard is resolved or expires. Message history remains available after the simulation is stopped. Delivery runs through the local server.

Open **Risk Assessment** and select the receiving vehicle to see its **Received V2V hazards** factor and driver alert. The strongest active V2V warning within 1 km adds up to 15 points to that vehicle's score, capped at 100 overall. Its contribution is halved when the same hazard already contributes to camera risk. Multiple messages about the same hazard count once. Resolution, expiry, or leaving the relevance range removes its contribution on reassessment. The saved alert remains in history.

### Send a driver text message

1. Apply the latest migration and create two driver accounts. Open the second account in a separate browser profile or private window to keep both sessions active.
2. From the first account, open [Driver Messages](http://localhost:3000/dashboard/v2v), select **Text messages**, enter the second driver's registered email, and send a message.
3. Open **Text messages** in the second session. The conversation shows an unread count, and the sender sees **Delivered** after the receiving inbox syncs.
4. Open the conversation in the second session to clear its unread count and send a reply. The sender sees **Read** after the conversation syncs. Reload either session to see the saved conversation and receipts.

**Sent** means FleetGuard saved the message. The inbox checks for updates every few seconds while the page is visible. Text messages work without a running simulation or paired devices. Use the **V2V hazard alerts** tab for nearby vehicle warnings.

### Manage your operator profile

Apply the latest database migrations and open **Profile** to update your display name, organization, and contact phone. **Workspace preferences** saves theme and language to your account. While signed out, those controls apply to the demo in the current browser.

In **Session settings**, turn off **Keep me signed in on this browser** and save to move the current session into this tab. It survives a reload of that tab. Normal session expiry still applies. Use **Sign out** to end the current session.

### Pair a simulated device

1. Apply the latest migration and open **Device Registry** on [V2V Communication](http://localhost:3000/dashboard/v2v/operations). Enter a unique device ID and select **Register simulated device**.
2. Start the two-vehicle simulation if needed. Select a vehicle on the device row and choose **Save pairing**.
3. The paired device sends a heartbeat on each simulation tick. Its status goes offline 15 seconds after the last heartbeat, and the registry retains the pairing and last heartbeat timestamp. Restart the simulation to bring the device online again or select **Unpaired** to remove its pairing.

An authenticated owner can also send a test heartbeat to a paired simulated device with `POST /api/v1/devices/{device_id}/heartbeat`, using the UUID returned by registration.

### Run the ESP32 gateway bridge

The [gateway setup and protocol guide](hardware-bridge/README.md) covers radio enrollment, the serial host bridge, and the simulated two-radio test. The gateway stores device telemetry and heartbeats and forwards saved hazards to nearby radios. Its outbox retries pending alerts and confirms receipt only after the intended radio acknowledges them.

For the **Live Feed**, follow the [camera publisher setup](hardware-bridge/README.md#esp32-camera-snapshots) to use a sample clip or an ESP32-CAM snapshot URL. Apply the latest migration and configure the local YOLO weights to enable detection. The same feed shows the paired truck, last frame, AI status, and disconnect recovery.

To run the integration test, point `DATABASE_URL` at a disposable PostgreSQL database, apply the migrations, and run `python -m pytest tests` from `backend/` with `RUN_DATABASE_TESTS=1`.

To run the full two-vehicle simulation check, also set `CAMERA_SAMPLE_VIDEO` to a local copy of the OpenCV sample clip and `YOLO_MODEL_PATH` to the model weights. From `backend/`, run `python -m pytest tests/test_camera_hazards.py -k two_vehicle_simulation -q`. The test follows saved telemetry and advisories through real video inference, hazard acknowledgment and resolution, V2V receipt, and saved driver alerts in one driver session.

The clip analyzer samples up to 20 frames and saves frames with detections. The coordinates you enter apply to the whole clip. Each upload can create one open hazard per qualifying category.

---

## 📁 Project Structure

```
roadguard-360/
├── frontend/                 # Next.js application
│   ├── app/                  # App Router pages
│   ├── components/           # Reusable UI components
│   ├── hooks/                # Custom React hooks
│   ├── services/             # API client, WebSocket
│   ├── types/                # Shared TypeScript types
│   └── styles/               # Global styles (Tailwind)
├── backend/                  # FastAPI Application
│   ├── app/
│   │   ├── api/v1/           # API routes
│   │   ├── core/             # Config, DB, logging, middleware
│   │   ├── models/           # SQLAlchemy models
│   │   ├── schemas/          # Pydantic schemas
│   │   ├── services/         # Business logic
│   │   ├── engines/          # Core computation engines
│   │   └── integrations/     # External integrations
│   └── tests/
├── ai-engine/                # AI/ML Components (Build 3)
├── hardware-bridge/          # Hardware Integration (Build 5)
├── database/                 # Migrations & Seed Data
├── docs/                     # Documentation
│   ├── architecture/         # Architecture docs
│   ├── api/                  # API standards
│   ├── build-reports/        # Build completion reports
│   └── integration/          # Integration guides
└── docker-compose.yml
```

---

## 🛠️ Development Commands

### Frontend
```bash
cd frontend

npm run dev          # Start dev server
npm run build        # Production build
npm run start        # Start production server
npm run lint         # ESLint
npm run type-check   # TypeScript check
npm run test         # Jest tests
npm run format       # Prettier format
npm run format:check # Prettier check
```

### Backend
```bash
cd backend

# With virtual environment activated
uvicorn app.main:app --reload          # Dev server
pytest                                 # Run tests
pytest --cov=app                       # With coverage
ruff check .                           # Lint
ruff format .                          # Format
black .                                # Format (alternative)
mypy app                               # Type check
alembic revision --autogenerate -m "msg"  # New migration
alembic upgrade head                   # Apply migrations
```

### Docker
```bash
docker compose up -d           # Start all
docker compose down            # Stop all
docker compose logs -f backend # Backend logs
docker compose exec backend bash  # Backend shell
docker compose exec db psql -U roadguard  # Database shell
```

---

## 🔧 Configuration

### Environment Variables

For a local backend, copy the repository's `.env.example` to `backend/.env`. Docker Compose sets the default database and Redis URLs in `docker-compose.yml`.

| Variable | Used for |
|----------|----------|
| `DATABASE_URL` | PostgreSQL connection. Update it if you use a database other than the example. |
| `REDIS_URL` | Redis connection. Update it if Redis is hosted elsewhere. |
| `SECRET_KEY` | JWT signing key. Use a unique key of at least 32 characters outside local development. |
| `OPENWEATHER_API_KEY` | Optional live weather integration. |
| `YOLO_MODEL_PATH` | Path to the local model weights for camera analysis. |
| `GATEWAY_SERIAL_PORT` | Serial port for the optional ESP32 gateway bridge. |

See `.env.example` for complete list.

---

## 📚 Documentation

| Document | Description |
|----------|-------------|
| `docs/PROJECT_CONTEXT.md` | **READ FIRST** - Complete project context |
| `docs/MASTER_PROJECT_STATUS.md` | Current build status and progress |
| `docs/architecture/SYSTEM_ARCHITECTURE.md` | Technical architecture |
| `docs/architecture/DATABASE_DESIGN.md` | Database schema and migrations |
| `docs/architecture/SHARED_DATA_CONTRACTS.md` | Shared TypeScript/Pydantic types |
| `docs/api/API_STANDARDS.md` | API design standards |
| `docs/AGENT_DEVELOPMENT_GUIDELINES.md` | How build agents must work |

---

## 🧪 Testing

```bash
# Frontend
cd frontend && npm run test

# Backend
cd backend && pytest -v

# With coverage
cd backend && pytest --cov=app --cov-report=html
```

---

## 🐳 Docker Services

| Service | Port | Description |
|---------|------|-------------|
| frontend | 3000 | Next.js dev server |
| backend | 8000 | FastAPI server |
| db | 5432 | PostgreSQL |
| redis | 6379 | Redis cache |
| pgadmin | 5050 | Database admin (profile: tools) |
| redis-commander | 8081 | Redis admin (profile: tools) |

**Start with tools:**
```bash
docker compose --profile tools up -d
```

---

## 🤝 Contributing

This project follows a **multi-agent build system**. See `docs/AGENT_DEVELOPMENT_GUIDELINES.md` for how to contribute.

### For Human Contributors

1. Read `docs/PROJECT_CONTEXT.md`
2. Check `docs/MASTER_PROJECT_STATUS.md` for current build
3. Follow the build's assigned folder ownership
4. Submit PR with proper commit messages
5. Ensure tests pass and contracts updated

---

## 📋 Build Roadmap

| Build | Name | Status | Target |
|-------|------|--------|--------|
| 0 | Initialization | ✅ Complete | - |
| 1 | Foundation & Core Dashboard | ⏳ Next | Core platform |
| 2 | Dynamic Speed Intelligence | 📋 Planned | Speed engine |
| 3 | AI Road Hazard Detection | 📋 Planned | YOLO + OpenCV |
| 4 | Road Intelligence Dashboard | 📋 Planned | Authority tools |
| 5 | V2V Integration & Final System | 📋 Planned | Full integration |

---

## ⚠️ Important Notes

- **Simulation First:** All development uses simulated data initially
- **Hardware Later:** ESP32/ESP-NOW integration in Build 5 only
- **Shared Contracts:** All types defined in `frontend/types/` and `backend/app/schemas/`
- **No Direct DB Access:** Frontend never connects directly to database
- **API Versioning:** All endpoints under `/api/v1/`

---

## 📄 License

MIT License - see [LICENSE](LICENSE) for details.

---

## 🙏 Acknowledgments

- Next.js team for the amazing React framework
- FastAPI team for the high-performance Python API framework
- Ultralytics for YOLO implementation
- OpenStreetMap contributors for map data
- All open-source libraries that make this possible

---

**Fleet Guard** - Making roads safer through intelligence 🛣️🛡️
