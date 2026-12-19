# ROADGUARD 360

**AI-Powered Intelligent Road Safety and Predictive Hazard Management Platform**

[![License](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Next.js](https://img.shields.io/badge/Next.js-14-black)](https://nextjs.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.110-green)](https://fastapi.tiangolo.com/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-blue)](https://www.postgresql.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-blue)](https://www.typescriptlang.org/)
[![Python](https://img.shields.io/badge/Python-3.11+-yellow)](https://www.python.org/)

---

## 🎯 Project Vision

ROADGUARD 360 is a hybrid hardware-software road safety ecosystem designed to reduce accidents on rural roads and high-speed highways through:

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
│                      ROADGUARD 360 PLATFORM                     │
├─────────────────────────────────────────────────────────────────┤
│  Frontend (Next.js 14)     │  Backend (FastAPI)                │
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

## 🚀 Quick Start

### Prerequisites

- **Docker** + **Docker Compose** (recommended)
- OR: Node.js 20+, Python 3.11, PostgreSQL 16, Redis 7

### Option 1: Docker Compose (Easiest)

```bash
# Clone and navigate
cd roadguard-360

# Copy environment template
cp .env.example .env

# Start all services. The backend applies Alembic migrations before starting.
docker compose up --build -d

# View logs
docker compose logs -f backend frontend

# Optional development fixtures, including road geometry and posted speed limits
docker compose exec backend python -m database.seed.seed
```

**Access Points:**
- Frontend: http://localhost:3000
- Backend API: http://localhost:8000
- API Docs: http://localhost:8000/docs
- pgAdmin: http://localhost:5050 (admin@roadguard.local / admin)
- Redis Commander: http://localhost:8081

### Option 2: Local Development

#### Backend
```bash
cd backend

# Create virtual environment
python -m venv .venv
source .venv/bin/activate  # Windows: .venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt

# Copy environment
cp ../.env.example .env

# With PostgreSQL running, migrate the database from backend/
python -m alembic upgrade head

# Start server
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

#### Frontend
```bash
cd frontend

# Install dependencies
npm ci

# Copy environment
cp ../.env.example .env.local

# Start dev server
npm run dev
```

### Run the driver simulation

1. Open [Live Map](http://localhost:3000/dashboard/map).
2. Create a driver account or sign in with an existing account.
3. Select **Start simulation**. Keep the map open to advance the simulation automatically.
4. Select a vehicle marker or a vehicle in the list to see its current speed and saved advisory. Select **Stop simulation** to pause movement. The last recorded positions and advisories are available after reloading the map.

The simulator is available in development with `SIMULATION_ENABLED=true`. Seed the database to use the supplied road segments and posted speed limits. When the seed data is absent, the simulator uses its built-in demonstration route and the speed engine’s default limit. The playback state is local to one API process. Telemetry and advisories are stored in PostgreSQL.

Open [Speed Intelligence](http://localhost:3000/dashboard/speed) to start or stop the same simulation, select a vehicle, and compare its speed with the saved advisory. A live warning appears when speed exceeds the advisory. Violation history shows the latest 20 saved samples above the advisory for the selected vehicle and time range. Saved readings and history remain available after stopping the simulation.

Open [Risk Assessment](http://localhost:3000/dashboard/risk) to see the live score and its contributing factors. Current speed contributes up to 45 points, reaching the cap at 40 km/h above the saved advisory. Violation samples from the past five minutes contribute 3 points each, up to 15. The highest severity of any open camera hazard within 500 m contributes 10, 20, 30, or 40 points for low through critical severity. Acknowledged hazards keep contributing until resolution or expiration.

Apply the latest migration to enable **Assessment History** and **Driver Alert History**. FleetGuard saves a snapshot on new telemetry or a relevant change in risk inputs. A rising score can raise an alert for a new speeding episode, a worsening speed deviation that raises the risk level, or a stronger nearby camera hazard. Repeat alerts during a speeding episode have a 60-second cooldown. Receiving a relevant V2V hazard can also raise an alert. When several qualify at once, a received V2V warning takes priority, followed by a camera hazard and then speeding. The dashboard shows a relevant alert for up to 60 seconds and keeps the saved alert in history after it expires. New alerts require telemetry from the last 60 seconds.

### Share a hazard between simulated vehicles

1. Apply the latest migration. Sign in on [V2V Communication](http://localhost:3000/dashboard/v2v) and select **Start two-vehicle simulation**. If another simulation is running, stop it first.
2. Use an existing open hazard within 500 m of the sender, or analyze a camera clip in **Hazard Detection** using the position shown on the V2V dashboard.
3. Select **SIM-001**, choose the saved hazard, and select **Share hazard**. Switch to **SIM-002** to see the received alert in the **Live Inbox** and **Message History**.

Each share reaches vehicles within 500 m in the same simulation run whose telemetry is no more than 30 seconds old. A sender delivers a given hazard to each recipient once. The live alert lasts up to 60 seconds and clears earlier if the hazard is resolved or expires. Message history remains available after the simulation is stopped. Delivery runs through the local server.

Open **Risk Assessment** and select the receiving vehicle to see its **Received V2V hazards** factor and driver alert. The strongest active V2V warning within 1 km adds up to 15 points to that vehicle's score, capped at 100 overall. Its contribution is halved when the same hazard already contributes to camera risk. Multiple messages about the same hazard count once. Resolution, expiry, or leaving the relevance range removes its contribution on reassessment. The saved alert remains in history.

### Pair a simulated device

1. Apply the latest migration and open **Device Registry** on [V2V Communication](http://localhost:3000/dashboard/v2v). Enter a unique device ID and select **Register simulated device**.
2. Start the two-vehicle simulation if needed. Select a vehicle on the device row and choose **Save pairing**.
3. The paired device sends a heartbeat on each simulation tick. Its status goes offline 15 seconds after the last heartbeat, and the registry retains the pairing and last heartbeat timestamp. Restart the simulation to bring the device online again or select **Unpaired** to remove its pairing.

An authenticated owner can also send a test heartbeat to a paired simulated device with `POST /api/v1/devices/{device_id}/heartbeat`, using the UUID returned by registration.

### Run the ESP32 gateway bridge

The [gateway setup and protocol guide](hardware-bridge/README.md) covers radio enrollment, the serial host bridge, and the simulated two-radio test. The gateway stores device telemetry and heartbeats and forwards saved hazards to nearby radios. Its outbox retries pending alerts and confirms receipt only after the intended radio acknowledges them.

To run the integration test, point `DATABASE_URL` at a disposable PostgreSQL database, apply the migrations, and run `python -m pytest tests` from `backend/` with `RUN_DATABASE_TESTS=1`.

To run the full two-vehicle simulation check, also set `CAMERA_SAMPLE_VIDEO` to a local copy of the OpenCV sample clip and `YOLO_MODEL_PATH` to the model weights. From `backend/`, run `python -m pytest tests/test_camera_hazards.py -k two_vehicle_simulation -q`. The test follows saved telemetry and advisories through real video inference, hazard acknowledgment and resolution, V2V receipt, and saved driver alerts in one driver session.

### Analyze a camera clip

1. Install the AI engine with `python -m pip install -e ./ai-engine` from the repository root. Set `YOLO_MODEL_PATH` on the backend to the absolute path to trusted local YOLO weights, such as [Ultralytics YOLOv8n](https://github.com/ultralytics/assets/releases/tag/v8.2.0).
2. Apply the latest database migration. Sign in on Live Map and start the simulation once if your account has no vehicles.
3. Open [Hazard Detection](http://localhost:3000/dashboard/hazards), select a vehicle, enter the clip's map coordinates, and upload a video such as [OpenCV's vtest.avi](https://github.com/opencv/opencv/blob/4.x/samples/data/vtest.avi).
4. Review the saved frames and linked hazards. The reporting driver or road authority can acknowledge or resolve a hazard in Hazard Detection or Live Map. Acknowledged hazards stay on the map until resolved or expired.

The clip analyzer samples up to 20 frames and saves frames with detections. A location supplied for a clip is a map reference for the whole sample. The analyzer creates at most one open hazard per qualifying category in that upload. The API for separate detection submissions can also use vehicle telemetry recorded within 30 seconds before the frame. Detections without coordinates are saved without a map hazard.

To include the real-video integration test, also set `CAMERA_SAMPLE_VIDEO` to the local video path and `YOLO_MODEL_PATH` to the local model weights.

---

## 📁 Project Structure

```
roadguard-360/
├── frontend/                 # Next.js 14 Application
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
docker-compose up -d           # Start all
docker-compose down            # Stop all
docker-compose logs -f backend # Backend logs
docker-compose exec backend bash  # Backend shell
docker-compose exec db psql -U roadguard  # Database shell
```

---

## 🔧 Configuration

### Environment Variables

Copy `.env.example` to `.env` and configure:

| Variable | Description | Required |
|----------|-------------|----------|
| `DATABASE_URL` | PostgreSQL connection string | Yes |
| `REDIS_URL` | Redis connection string | Yes |
| `SECRET_KEY` | JWT signing key (32+ chars) | Yes |
| `OPENWEATHER_API_KEY` | Weather data (Build 2) | Build 2+ |
| `YOLO_MODEL_PATH` | AI model path (Build 3) | Build 3+ |
| `GATEWAY_SERIAL_PORT` | Hardware gateway (Build 5) | Build 5+ |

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
docker-compose --profile tools up -d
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

**ROADGUARD 360** - Making roads safer through intelligence 🛣️🛡️
