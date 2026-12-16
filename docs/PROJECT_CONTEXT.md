# ROADGUARD 360 - Project Context

**Version:** 1.4
**Last Updated:** 2024-12-15
**Status:** BUILD 4 IN PROGRESS - Road Intelligence Dashboard

---

## 1. Complete Project Overview

### What is ROADGUARD 360?

ROADGUARD 360 is an **AI-Powered Intelligent Road Safety and Predictive Hazard Management Platform** designed to reduce accidents on rural roads and high-speed highways through predictive warnings, intelligent monitoring, and vehicle-to-vehicle communication.

### Why Are We Building It?

Road accidents on rural highways claim thousands of lives annually. Key contributing factors include:
- **Over-speeding** on curves and hazardous sections
- **Poor visibility** due to weather, fog, or night conditions
- **Delayed hazard communication** between vehicles and authorities
- **Lack of real-time road intelligence** for drivers and authorities
- **Infrastructure deficiencies** (potholes, missing signs, poor lighting)

### Target Users

| User Type | Description | Primary Interface |
|-----------|-------------|-------------------|
| **Drivers** | Individual vehicle operators | Driver Safety Dashboard (mobile/web) |
| **Fleet Operators** | Commercial fleet managers | Fleet monitoring dashboard |
| **Road Authorities** | Government transport departments | Road Intelligence Dashboard |
| **Emergency Services** | First responders | Authority action management |
| **System Admins** | Platform operators | Admin panel |

### Overall Vision

Create a unified platform where:
1. **Every vehicle** shares safety-critical information in real-time
2. **AI-powered cameras** detect hazards before drivers encounter them
3. **Predictive algorithms** calculate safe speeds for current conditions
4. **Authorities** receive actionable intelligence for infrastructure improvements
5. **All components** integrate seamlessly as ONE platform, not separate tools

---

## 2. Complete System Modules

### Module A — Dynamic Speed Intelligence
**Purpose:** Calculate and display context-aware safe speeds

**Functionality:**
- Display current vehicle speed vs. recommended advisory speed
- Factor in: posted speed limits, road curvature, weather, visibility, road conditions, detected hazards
- Generate speed warnings (visual + haptic/audible)
- Maintain speed event history for analytics

**Inputs:** Vehicle telemetry, road segment data, weather, hazard events, V2V messages
**Outputs:** Speed recommendations, violation events, analytics data
**Dependencies:** Road segments (Build 1), Weather data (Build 2), Hazards (Build 3), V2V (Build 5)

**Initial Implementation:** Rule-based calculations with simulated data

---

### Module B — V2V Communication
**Purpose:** Enable vehicles to exchange safety-critical information

**Functionality:**
- Vehicle-to-vehicle messaging: vehicle ID, speed, GPS position, direction, hazard/emergency messages
- ESP-NOW protocol for direct ESP32-to-ESP32 communication
- Gateway architecture for hardware-to-backend message routing
- Message prioritization and TTL-based forwarding

**Inputs:** Vehicle telemetry, hazard events, emergency triggers
**Outputs:** V2V messages to nearby vehicles, backend ingestion
**Dependencies:** Vehicle registration (Build 1), Hazard detection (Build 3), Hardware gateway (Build 5)

**Hardware Integration:** Future build - ESP32 units with ESP-NOW

---

### Module C — AI-Based Road Hazard Detection
**Purpose:** Computer vision detection of road hazards in real-time

**Functionality:**
- YOLO + OpenCV for object detection from camera feed
- Support webcam/video input initially, ESP32-CAM later
- Detect: vehicles, pedestrians, bicycles, motorcycles, animals
- Display: bounding boxes, confidence scores, classifications
- Generate hazard events for platform consumption
- Detection history and analytics

**Inputs:** Camera feed (webcam/video file/ESP32-CAM stream)
**Outputs:** Detection results, hazard events, annotated video stream
**Dependencies:** Vehicle/camera registration (Build 1), Hazard event system (Build 1)

**Model Scope:** COCO classes + custom road hazard classes. **Road defects (potholes, cracks) only if model is trained/validated for them.**

---

### Module D — Driver Warning and Alert System
**Purpose:** Present clear, prioritized warnings to drivers

**Functionality:**
- Speed warnings (exceeding recommended/advisory)
- Detected hazard alerts (with direction, distance, severity)
- Nearby vehicle alerts (V2V)
- Weather/visibility warnings
- Minimal distraction interface - automotive safety standards
- Support future hardware displays and audible/haptic alerts

**Inputs:** Speed recommendations, hazard events, V2V messages, weather
**Outputs:** Prioritized alerts to driver display
**Dependencies:** All other modules

---

### Module E — Unified Road Risk Assessment
**Purpose:** Combine all data sources into explainable risk scores

**Functionality:**
- Fuse: speed, road conditions, weather, visibility, AI detections, V2V
- Calculate risk level (Safe/Caution/Warning/Danger) with documented methodology
- Prioritize alerts by severity and relevance
- Consistent risk classifications across all modules
- Explainable risk factors for each assessment

**Inputs:** All module outputs
**Outputs:** Risk assessments, prioritized alerts, analytics
**Dependencies:** All modules

---

### Module F — Road Intelligence and Authority Dashboard
**Purpose:** Authority-facing analytics and management

**Functionality:**
- Live hazard map with clustering
- Risk heatmaps and hotspot analysis
- Potential high-risk location identification (distinguish from official blackspots)
- Infrastructure issue reporting: potholes, damaged signs, missing reflectors, broken streetlights, damaged barriers, poor road markings, dangerous curves
- Report workflow: Reported → Verified → Assigned → In Progress → Resolved
- Analytics: hazard trends, resolution times, risk evolution
- Authority action tracking

**Inputs:** Hazard events, infrastructure reports, risk assessments, authority actions
**Outputs:** Maps, analytics, reports, action tracking
**Dependencies:** Hazard detection (Build 3), Risk assessment (Build 2/5), Infrastructure reporting (Build 4)

---

## 3. Future Build Roadmap

| Build | Objective | Key Features | Deliverables |
|-------|-----------|--------------|--------------|
| **Build 1** | Foundation & Core Dashboard | Project structure, backend, database, navigation, core dashboard, user roles, simulated vehicle data, all API stubs | Running frontend + backend, vehicle CRUD, telemetry ingestion, simulation API, dashboard with real-time UI, JWT auth, Docker setup |
| **Build 2** | Dynamic Speed Intelligence | **✅ COMPLETE** - Live speed monitoring, recommended speed calculation, curve warnings, weather adjustment, road condition analysis, speed violation history | Speed recommendation engine (physics-based), 6 seeded road segments with curvature, OpenWeatherMap integration, road condition analyzer, violation tracking, frontend speed dashboard |
| **Build 3** | AI Road Hazard Detection | **✅ COMPLETE** - YOLOv8 (Ultralytics) detection, multi-source video input (webcam, video file, RTSP, MJPEG), real-time pipeline, hazard classification (vehicles, pedestrians, animals, obstacles), severity calculation, model registry, ONNX export, metrics evaluation, REST API + WebSocket (MJPEG streaming) | Detection pipeline, model integration, annotated stream, hazard event API, AI engine (11 files), backend models/services/routes |
| **Build 4** | Road Intelligence Dashboard | Live hazard map, risk heatmap, blackspot identification, infrastructure reporting, authority actions, analytics | Map visualization, reporting workflow, authority dashboard, analytics engine |
| **Build 5** | V2V Integration & Final System | ESP32 gateway, V2V simulation, hardware interfaces, unified risk engine, alert prioritization, system monitoring, E2E testing | Hardware gateway, V2V protocol, risk fusion, integrated platform |

### Build Boundaries (What Each Build Must NOT Implement)

| Build | Must NOT Implement |
|-------|-------------------|
| Build 1 | Speed intelligence engine, AI detection pipeline, hazard maps, V2V protocol, hardware integration (API stubs only) |
| Build 2 | AI detection pipeline, hazard maps, V2V protocol, hardware integration, authority workflows |
| Build 3 | Speed intelligence engine, hazard maps, V2V protocol, hardware integration, authority workflows |
| Build 4 | AI detection pipeline, V2V protocol, hardware integration, speed intelligence engine |
| Build 5 | Core dashboard, speed engine, AI detection pipeline, hazard maps (integrates only) |

### Integration Points

```
Build 1 (Foundation) ◄─────────────────────────────────────┐
    │                                                      │
    ▼                                                      │
Build 2 (Speed) ──────► Build 5 (Integration) ◄───────────┤
    │                    ▲                    ▲             │
    ▼                    │                    │             │
Build 3 (AI) ────────────┘                    │             │
    │                                         │             │
    ▼                                         │             │
Build 4 (Authority) ──────────────────────────┘             │
                                                             │
    All builds share: Database, API contracts, Types, Auth  │
```

---

## 4. Technical Architecture and Shared Standards

### Technology Stack

| Layer | Technology | Version |
|-------|------------|---------|
| **Frontend** | Next.js + React + TypeScript | 14+ / 18+ / 5+ |
| **Styling** | Tailwind CSS | 3.4+ |
| **Charts** | Recharts | 2.12+ |
| **Maps** | Leaflet + React-Leaflet | 1.9+ / 4.2+ |
| **Icons** | Lucide React | 0.400+ |
| **Backend** | FastAPI + Python | 0.110+ / 3.11+ |
| **Database** | PostgreSQL + SQLAlchemy | 16 / 2.0+ |
| **Cache** | Redis | 7+ |
| **Migrations** | Alembic | 1.13+ |
| **AI/ML** | YOLO (Ultralytics) + OpenCV | 8.2+ / 4.9+ |
| **Real-time** | WebSockets (native) | - |
| **Container** | Docker + Docker Compose | - |

### Repository Structure

```
roadguard-360/
├── frontend/                 # Next.js application
│   ├── app/                  # App Router pages
│   ├── components/           # Reusable UI components
│   ├── hooks/                # Custom React hooks
│   ├── services/             # API client, WebSocket
│   ├── types/                # Shared TypeScript types
│   └── styles/               # Global styles, Tailwind
├── backend/                  # FastAPI application
│   ├── app/
│   │   ├── api/              # API routes (v1)
│   │   ├── core/             # Config, DB, logging, middleware
│   │   ├── models/           # SQLAlchemy models
│   │   ├── schemas/          # Pydantic schemas
│   │   ├── services/         # Business logic
│   │   ├── engines/          # Core engines (speed, risk, fusion)
│   │   └── integrations/     # External integrations
│   └── tests/
├── ai-engine/                # AI/ML components (Build 3)
│   ├── detection/            # Detection pipelines
│   ├── models/               # Model files, configs
│   ├── preprocessing/        # Image/video preprocessing
│   └── evaluation/           # Model evaluation
├── hardware-bridge/          # Hardware integration (Build 5)
│   ├── gateway/              # ESP-NOW to backend gateway
│   ├── protocols/            # Communication protocols
│   └── simulator/            # Hardware simulators
├── database/                 # Database management
│   ├── migrations/           # Alembic migrations
│   └── seed/                 # Seed data
├── docs/                     # Documentation
│   ├── architecture/         # Architecture docs
│   ├── api/                  # API documentation
│   ├── build-reports/        # Build completion reports
│   └── integration/          # Integration guides
└── docker-compose.yml
```

### Database Approach

- **PostgreSQL 16** with **asyncpg** driver
- **SQLAlchemy 2.0** async ORM
- **Alembic** for migrations
- **Shared models** in `backend/app/models/`
- **Multi-tenant ready** (vehicle/owner separation)

### API Conventions

- **RESTful** with `/api/v1/` prefix
- **JSON** request/response
- **Standard envelope**: `{ success, data, error, meta }`
- **Pagination**: `page`, `page_size` → `total`, `total_pages`
- **Filtering**: Query parameters
- **Errors**: HTTP status + `{ code, message, details }`
- **Versioning**: URL-based (`/api/v1/`)

### Authentication & Roles

| Role | Permissions |
|------|-------------|
| `driver` | Own vehicle telemetry, speed recommendations, hazard alerts |
| `authority` | All hazards, infrastructure reports, authority actions, analytics |
| `admin` | Full system access, user management, configuration |

### Real-time Communication

- **WebSockets** for live updates (telemetry, hazards, speed warnings)
- **Channels**: per-vehicle, global hazards, authority notifications
- **Protocol**: JSON events with `{ event, timestamp, payload }`

### Error Handling

- **Structured logging** with `structlog` (JSON in production)
- **Request ID** propagation via `X-Request-ID` header
- **Global exception handlers** for validation, HTTP, and unexpected errors
- **Sentry** integration for production error tracking

### Logging Standards

- **Levels**: DEBUG, INFO, WARNING, ERROR, CRITICAL
- **Format**: JSON with timestamp, level, logger, message, context
- **Correlation**: Request ID in all log entries
- **Sampling**: High-volume endpoints use DEBUG for verbose logs

### Testing Standards

- **Unit tests**: `pytest` with `pytest-asyncio`
- **Integration tests**: Testcontainers for DB/Redis
- **Coverage target**: 80%+ for business logic
- **Naming**: `test_<module>_<function>_<scenario>`

---

## 5. Integration Rules

**Every build agent MUST:**

1. **Read** `docs/PROJECT_CONTEXT.md` before writing code
2. **Read** `docs/MASTER_PROJECT_STATUS.md` to understand current progress
3. **Read** relevant architecture and shared contract documents
4. **Follow** established folder structure and naming conventions
5. **Use** existing APIs, database models, and shared components
6. **Avoid** modifying another build's work without coordination
7. **Document** every new API, schema, dependency, integration requirement
8. **Report** architectural changes to Master Agent before implementing
9. **Never** silently change a shared contract

### Shared Contract Change Process

```
1. Propose change in build report
2. Master Agent reviews impact on other builds
3. If approved: Update SHARED_DATA_CONTRACTS.md
4. All affected builds update their code
5. Integration test in Build 5
```

---

## 6. Simulation and Hardware Boundaries

### Current Simulation (Builds 1-4)

| Component | Simulation Approach | Labeling |
|-----------|---------------------|----------|
| Vehicle telemetry | Simulated routes, speeds, behaviors | `source: "simulated"`, `is_simulated: true` |
| V2V messages | Backend-generated broadcast | `source: "simulated"` |
| Weather | API or simulated cycles | `source: "simulated"` or `"api"` |
| Hazards | Injected at configured intervals | `detection_method: "simulated"` |
| Camera feed | Webcam or video file | `source: "simulated"` |

**Rule:** All simulated data MUST carry `source: "simulated"` and/or `is_simulated: true`

### Future Hardware (Build 5+)

| Hardware | Protocol | Integration Point |
|----------|----------|-------------------|
| ESP32 Vehicle Unit A | ESP-NOW → Gateway → Backend | `hardware-bridge/gateway` |
| ESP32 Vehicle Unit B | ESP-NOW → Gateway → Backend | `hardware-bridge/gateway` |
| ESP32-CAM | WiFi → Backend (MJPEG/RTSP) | `ai-engine/detection` |
| GPS Modules | UART → ESP32 → Gateway | Telemetry ingestion |
| IMU Sensors | I2C → ESP32 → Gateway | Telemetry ingestion |
| Roadside Sensors | LoRaWAN/MQTT → Backend | Infrastructure reports |

### Important Distinctions

- **ESP-NOW** ≠ **C-V2X / AIS-230**. ESP-NOW is a proprietary Espressif protocol for prototyping only.
- **Future C-V2X readiness** is an architectural goal (message formats, security), not current compliance.
- **Gateway required** to bridge ESP-NOW (2.4GHz, no IP) to backend (HTTPS/WSS).

---

## 7. Master Agent Responsibilities

The **Master Agent** (this role) is responsible for:

| Responsibility | Description |
|----------------|-------------|
| **Complete Understanding** | Maintain holistic view of all modules and builds |
| **Task Assignment** | Decompose work for specialist build agents |
| **Architectural Consistency** | Enforce shared patterns, contracts, conventions |
| **Contract Approval** | Gatekeeper for shared data contract changes |
| **Integration Conflict Resolution** | Mediate when builds have conflicting approaches |
| **Dependency Tracking** | Maintain build dependency graph |
| **Progress Tracking** | Update `MASTER_PROJECT_STATUS.md` after each build |
| **Build Review** | Review each build completion report |
| **Final Integration** | Ensure Build 5 produces working unified platform |

---

## 8. Mandatory Rule for Every Future Build

> **"Every build is one part of ROADGUARD 360, not an independent project. Build agents must understand the complete platform, implement only their assigned responsibilities, follow shared architecture and contracts, and deliver their work in a way that can be integrated into the final system."**

This rule appears in every build briefing and is non-negotiable.

---

## 9. Quick Reference: Key Files for Build Agents

| Document | Purpose | When to Read |
|----------|---------|--------------|
| `docs/PROJECT_CONTEXT.md` | This file - complete project overview | **Before starting ANY work** |
| `docs/MASTER_PROJECT_STATUS.md` | Current build status, progress, blockers | Before starting, after each build |
| `docs/architecture/SYSTEM_ARCHITECTURE.md` | Technical architecture details | Before implementing new modules |
| `docs/architecture/DATABASE_DESIGN.md` | Schema, relationships, migrations | Before DB changes |
| `docs/architecture/SHARED_DATA_CONTRACTS.md` | All shared TypeScript/Pydantic types | Before API/schema work |
| `docs/api/API_STANDARDS.md` | API conventions, patterns | Before adding endpoints |
| `docs/AGENT_DEVELOPMENT_GUIDELINES.md` | How agents should work | Before starting any build |

---

## 10. Version History

| Version | Date | Author | Changes |
|---------|------|--------|---------|
| 1.0 | 2024-12-14 | Master Agent | Initial project context creation |
| 1.1 | 2024-12-14 | Master Agent | Build 1 completed: All API route stubs, schemas, Dockerfiles, database migrations, seed script, simulation service implemented. Ready for Build 2. |
| 1.2 | 2024-12-15 | Master Agent | Build 2 completed: Speed recommendation engine with physics-based curve model, 7-factor rule engine, OpenWeatherMap integration, road condition analysis, 6 seeded road segments, complete API layer, frontend dashboard page. Ready for Build 3. |
| 1.3 | 2024-12-15 | Master Agent | Build 3 completed: AI Road Hazard Detection with YOLOv8 (Ultralytics), multi-source video input (webcam, video file, RTSP, MJPEG), real-time detection pipeline, hazard classification (vehicles, pedestrians, animals, obstacles), severity calculation, model registry, ONNX export, metrics evaluation, REST API + WebSocket (MJPEG streaming), SQLAlchemy models matching migrations. Ready for Build 4. |

---

*This document is the single source of truth for ROADGUARD 360. All developers, AI agents, and stakeholders must read it before contributing.*