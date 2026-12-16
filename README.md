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
- OR: Node.js 20+, Python 3.11+, PostgreSQL 16, Redis 7

### Option 1: Docker Compose (Easiest)

```bash
# Clone and navigate
cd roadguard-360

# Copy environment template
cp .env.example .env

# Start all services
docker-compose up -d

# View logs
docker-compose logs -f backend frontend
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

# Run migrations (when available)
alembic upgrade head

# Start server
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

#### Frontend
```bash
cd frontend

# Install dependencies
npm install

# Copy environment
cp ../.env.example .env.local

# Start dev server
npm run dev
```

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