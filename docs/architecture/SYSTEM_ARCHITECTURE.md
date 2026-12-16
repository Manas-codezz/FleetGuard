# ROADGUARD 360 - System Architecture

**Version:** 1.0
**Last Updated:** 2024-12-14
**Status:** INITIALIZATION PHASE

---

## 1. High-Level Architecture

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                           ROADGUARD 360 PLATFORM                              │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                              │
│  ┌──────────────┐    ┌──────────────┐    ┌──────────────┐    ┌──────────┐  │
│  │   DRIVER     │    │  AUTHORITY   │    │   FLEET      │    │  ADMIN   │  │
│  │  INTERFACE   │    │  INTERFACE   │    │  INTERFACE   │    │ INTERFACE│  │
│  └──────┬───────┘    └──────┬───────┘    └──────┬───────┘    └────┬─────┘  │
│         │                   │                   │                 │         │
│         └───────────────────┼───────────────────┼─────────────────┘         │
│                             ▼                   ▼                           │
│                    ┌─────────────────────────────────────┐                  │
│                    │         FRONTEND (Next.js)          │                  │
│                    │  Dashboard │ Maps │ Charts │ Alerts │                  │
│                    └───────────────────┬─────────────────┘                  │
│                                        │                                    │
│                    ┌───────────────────┼─────────────────┐                  │
│                    │    API GATEWAY    │  WEBSOCKET      │                  │
│                    │    (FastAPI)      │  SERVER         │                  │
│                    └───────────────────┼─────────────────┘                  │
│                                        │                                    │
│         ┌──────────────────────────────┼──────────────────────────────┐    │
│         │                              │                              │    │
│         ▼                              ▼                              ▼    │
│  ┌─────────────┐              ┌─────────────────┐            ┌───────────┐ │
│  │  CORE       │              │  AI ENGINE      │            │  HARDWARE │ │
│  │  SERVICES   │              │  (Build 3)      │            │  BRIDGE   │ │
│  │             │              │                 │            │  (Build 5)│ │
│  │ • Vehicles  │              │ • YOLO Detection│            │           │ │
│  │ • Telemetry │              │ • OpenCV        │            │ • ESP-NOW │ │
│  │ • Speed     │              │ • Preprocessing │            │ • Gateway │ │
│  │ • Risk      │              │ • Evaluation    │            │ • Simulator│ │
│  │ • Hazards   │              │                 │            │           │ │
│  │ • V2V       │              │                 │            │           │ │
│  └──────┬──────┘              └────────┬────────┘            └─────┬─────┘ │
│         │                              │                           │       │
│         └──────────────────────────────┼───────────────────────────┘       │
│                                        │                                    │
│                                        ▼                                    │
│                          ┌─────────────────────────┐                        │
│                          │      DATA LAYER         │                        │
│                          │  ┌────────┐ ┌────────┐  │                        │
│                          │  │PostgreSQL│ │ Redis  │  │                        │
│                          │  │  (Primary)│ │(Cache/ │  │                        │
│                          │  │          │ │ PubSub)│  │                        │
│                          │  └────────┘ └────────┘  │                        │
│                          └─────────────────────────┘                        │
│                                                                              │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## 2. Component Architecture

### 2.1 Frontend (Next.js 14+)

```
frontend/
├── app/                    # App Router pages
│   ├── (auth)/            # Auth group (login, register)
│   ├── (dashboard)/       # Protected dashboard routes
│   │   ├── driver/        # Driver Safety Dashboard
│   │   ├── authority/     # Authority Dashboard
│   │   └── fleet/         # Fleet Dashboard
│   ├── api/               # API route handlers (proxy)
│   └── layout.tsx         # Root layout
├── components/            # Reusable UI components
│   ├── ui/                # Base components (Button, Card, Input, Badge)
│   ├── charts/            # Recharts wrappers
│   ├── maps/              # Leaflet map components
│   ├── vehicle/           # Vehicle-specific components
│   ├── hazard/            # Hazard display components
│   └── layout/            # Layout components (Header, Sidebar)
├── hooks/                 # Custom React hooks
│   ├── useApi.ts          # API client hook
│   ├── useWebSocket.ts    # WebSocket connection
│   ├── useVehicles.ts     # Vehicle data fetching
│   └── useTelemetry.ts    # Real-time telemetry
├── services/              # API service layer
│   ├── api.ts             # Axios client + endpoints
│   └── websocket.ts       # WebSocket service
├── types/                 # Shared TypeScript types
│   └── index.ts           # All shared contracts
├── styles/                # Global styles
│   └── globals.css        # Tailwind + custom CSS
└── public/                # Static assets
```

**Key Patterns:**
- **Server Components** by default, Client Components where needed
- **Service Layer** for all API communication (no direct fetch in components)
- **React Query / SWR** for server state (to be added in Build 1)
- **WebSocket Hook** for real-time updates
- **Component Composition** over inheritance

### 2.2 Backend (FastAPI)

```
backend/app/
├── api/v1/                # API routes
│   ├── routes/            # Route modules
│   │   ├── vehicles.py
│   │   ├── telemetry.py
│   │   ├── speed.py
│   │   ├── hazards.py
│   │   ├── ai_detection.py
│   │   ├── risk.py
│   │   ├── roads.py
│   │   ├── infrastructure.py
│   │   ├── authority.py
│   │   ├── v2v.py
│   │   ├── devices.py
│   │   └── simulation.py
│   └── router.py          # Main router
├── core/                  # Core infrastructure
│   ├── config.py          # Pydantic Settings
│   ├── database.py        # SQLAlchemy async
│   ├── logging.py         # Structlog configuration
│   ├── middleware.py      # Custom middleware
│   ├── security.py        # Auth, JWT, passwords
│   └── exceptions.py      # Custom exceptions
├── models/                # SQLAlchemy models
│   ├── vehicle.py
│   ├── telemetry.py
│   ├── hazard.py
│   ├── road_segment.py
│   ├── infrastructure.py
│   ├── authority.py
│   ├── v2v.py
│   └── device.py
├── schemas/               # Pydantic schemas
│   ├── vehicle.py
│   ├── telemetry.py
│   ├── hazard.py
│   ├── speed.py
│   ├── risk.py
│   ├── road.py
│   ├── infrastructure.py
│   ├── authority.py
│   ├── v2v.py
│   └── device.py
├── services/              # Business logic
│   ├── vehicle_service.py
│   ├── telemetry_service.py
│   ├── speed_service.py
│   ├── hazard_service.py
│   ├── risk_service.py
│   ├── road_service.py
│   └── simulation_service.py
├── engines/               # Core computation engines
│   ├── speed_engine.py    # Speed recommendation logic
│   ├── risk_engine.py     # Risk assessment fusion
│   ├── curve_engine.py    # Curve analysis
│   └── fusion_engine.py   # Multi-source fusion (Build 5)
├── integrations/          # External integrations
│   ├── weather.py         # OpenWeatherMap
│   ├── maps.py            # OSM/Mapbox
│   ├── ai_detection.py    # YOLO/OpenCV wrapper
│   └── hardware_gateway.py # ESP-NOW gateway (Build 5)
└── main.py                # Application entry point
```

**Key Patterns:**
- **Dependency Injection** via FastAPI `Depends()`
- **Service Layer** for business logic (thin routes)
- **Repository Pattern** implicit via SQLAlchemy sessions
- **Pydantic** for validation + serialization
- **Async/Await** throughout for I/O efficiency

### 2.3 AI Engine (Build 3)

```
ai-engine/
├── detection/
│   ├── pipeline.py        # Detection pipeline orchestration
│   ├── yolo_detector.py   # Ultralytics YOLO wrapper
│   ├── opencv_processor.py # OpenCV preprocessing/postprocessing
│   └── result_processor.py # NMS, filtering, classification
├── models/
│   ├── configs/           # Model configurations
│   ├── weights/           # Model weights (.pt, .onnx)
│   └── registry.py        # Model registry/versioning
├── preprocessing/
│   ├── frame_extractor.py # Video frame extraction
│   ├── image_enhancer.py  # Low-light, weather enhancement
│   └── roi_selector.py    # Region of interest
└── evaluation/
    ├── metrics.py         # mAP, precision, recall
    ├── benchmark.py       # Inference speed benchmarking
    └── test_datasets/     # Validation datasets
```

### 2.4 Hardware Bridge (Build 5)

```
hardware-bridge/
├── gateway/
│   ├── esp_now_gateway.py    # ESP-NOW ↔ Backend bridge
│   ├── message_parser.py     # Binary protocol parsing
│   ├── device_manager.py     # Connected device registry
│   └── serial_handler.py     # Serial port communication
├── protocols/
│   ├── esp_now.py            # ESP-NOW protocol definition
│   ├── v2v_message.py        # V2V message format
│   └── telemetry.py          # Telemetry encoding/decoding
└── simulator/
    ├── vehicle_simulator.py  # Simulated ESP32 vehicle
    ├── cam_simulator.py      # Simulated ESP32-CAM
    └── scenario_runner.py    # Test scenario execution
```

---

## 3. Data Flow Architecture

### 3.1 Telemetry Ingestion Flow

```
Vehicle (Simulated/Hardware)
       │
       ▼
┌──────────────────┐
│  Telemetry API   │  POST /api/v1/telemetry/ingest
│  (Batch ingest)  │
└────────┬─────────┘
         │
         ▼
┌──────────────────┐
│  Telemetry       │  Validate, enrich, store
│  Service         │
└────────┬─────────┘
         │
         ├──────────────────┐
         ▼                  ▼
┌──────────────────┐ ┌──────────────────┐
│  PostgreSQL      │ │  Redis           │
│  (Persistent)    │ │  (Latest cache)  │
└──────────────────┘ └────────┬─────────┘
                              │
                              ▼
                    ┌──────────────────┐
                    │  WebSocket       │  Broadcast to subscribers
                    │  Server          │
                    └──────────────────┘
```

### 3.2 Hazard Detection Flow (Build 3)

```
Camera Feed (Webcam/Video/ESP32-CAM)
       │
       ▼
┌──────────────────┐
│  Frame           │  Extract frames @ FPS
│  Extractor       │
└────────┬─────────┘
         │
         ▼
┌──────────────────┐
│  Preprocessing   │  Resize, normalize, enhance
│  (OpenCV)        │
└────────┬─────────┘
         │
         ▼
┌──────────────────┐
│  YOLO            │  Inference (GPU/CPU)
│  Detector        │
└────────┬─────────┘
         │
         ▼
┌──────────────────┐
│  Post-processing │  NMS, confidence filter,
│                  │  class mapping, severity
└────────┬─────────┘
         │
         ├──────────────────┐
         ▼                  ▼
┌──────────────────┐ ┌──────────────────┐
│  Hazard Event    │ │  Annotated       │
│  Generation      │ │  Frame Stream    │
└──────────────────┘ └──────────────────┘
```

### 3.3 Speed Recommendation Flow (Build 2)

```
Vehicle Telemetry
       │
       ▼
┌──────────────────┐
│  Speed Engine    │
│  1. Get road     │
│     segment      │
│  2. Analyze      │
│     curvature    │
│  3. Check        │
│     weather      │
│  4. Check        │
│     hazards      │
│  5. Check        │
│     V2V          │
└────────┬─────────┘
         │
         ▼
┌──────────────────┐
│  Calculate       │  Base: speed limit
│  Factors         │  - Curve reduction
│                  │  - Weather reduction
│                  │  - Visibility reduction
│                  │  - Hazard reduction
│                  │  - V2V reduction
└────────┬─────────┘
         │
         ▼
┌──────────────────┐
│  Speed           │  Store + WebSocket
│  Recommendation  │  broadcast
└──────────────────┘
```

### 3.4 Risk Assessment Flow (Build 5)

```
┌─────────────┐ ┌─────────────┐ ┌─────────────┐ ┌─────────────┐
│  Speed      │ │  Weather    │ │  AI         │ │  V2V        │
│  Risk       │ │  Risk       │ │  Detection  │ │  Risk       │
│  Factor     │ │  Factor     │ │  Risk       │ │  Factor     │
└──────┬──────┘ └──────┬──────┘ └──────┬──────┘ └──────┬──────┘
       │               │               │               │
       └───────────────┼───────────────┼───────────────┘
                       ▼
            ┌─────────────────────┐
            │  Fusion Engine      │  Weighted combination
            │  (Build 5)          │  Explainable output
            └──────────┬──────────┘
                       │
                       ▼
            ┌─────────────────────┐
            │  Risk Assessment    │  Overall level + factors
            │  + Alert            │  Prioritized actions
            │  Prioritization     │
            └─────────────────────┘
```

---

## 4. Communication Protocols

### 4.1 REST API

- **Base URL:** `/api/v1/`
- **Format:** JSON
- **Auth:** Bearer JWT (Authorization header)
- **Pagination:** `page`, `page_size` query params
- **Filtering:** Query parameters (e.g., `?status=active&type=hazard`)
- **Sorting:** `sort=-created_at` (prefix `-` for desc)

### 4.2 WebSocket

- **Endpoint:** `/ws/{channel}` or `/ws` with subscription messages
- **Protocol:** JSON messages
- **Message Format:**
```json
{
  "event": "vehicle.telemetry",
  "timestamp": "2024-12-14T10:30:00Z",
  "payload": { ... }
}
```
- **Channels:**
  - `vehicle:{vehicle_id}` - Per-vehicle telemetry
  - `hazards:global` - All hazard alerts
  - `speed:warnings` - Speed recommendations
  - `v2v:broadcast` - V2V messages
  - `authority:notifications` - Authority alerts

### 4.3 ESP-NOW (Build 5 - Hardware)

- **Frequency:** 2.4 GHz
- **Protocol:** Espressif ESP-NOW (proprietary)
- **Encryption:** AES-128 (optional)
- **Message Format:** Binary (custom struct)
- **Gateway:** ESP32 Gateway → Serial/USB → Backend service
- **Note:** NOT C-V2X / AIS-230 compliant. Prototype only.

---

## 5. Security Architecture

### 5.1 Authentication

- **JWT Tokens** (HS256, configurable expiry)
- **Access Token:** 30 minutes
- **Refresh Token:** 7 days (stored in HttpOnly cookie)
- **Password Hashing:** bcrypt (12 rounds)

### 5.2 Authorization

| Role | Vehicles | Telemetry | Hazards | Speed | Risk | Roads | Infra | Authority | V2V | Devices | Admin |
|------|----------|-----------|---------|-------|------|-------|-------|-----------|-----|---------|-------|
| driver | R (own) | R/W (own) | R | R | R | R | R | - | R | - | - |
| authority | R | R | R/W | R | R | R/W | R/W | R/W | R | R | - |
| admin | R/W | R/W | R/W | R/W | R/W | R/W | R/W | R/W | R/W | R/W | R/W |

### 5.3 Data Protection

- **TLS 1.3** in production (terminated at load balancer)
- **Secrets** in environment variables (never in code)
- **PII Minimization:** No personal data in telemetry/hazards
- **Audit Logging:** All write operations logged

---

## 6. Deployment Architecture

### 6.1 Development (Docker Compose)

```
┌────────────────────────────────────────┐
│           docker-compose.yml            │
├────────────────────────────────────────┤
│  frontend:3000  ←──→  backend:8000     │
│       │                │               │
│       ▼                ▼               │
│    (host)          db:5432            │
│                    redis:6379         │
└────────────────────────────────────────┘
```

### 6.2 Production (Conceptual)

```
                    ┌─────────────┐
                    │  Load       │
                    │  Balancer   │  (TLS termination)
                    └──────┬──────┘
                           │
           ┌───────────────┼───────────────┐
           ▼               ▼               ▼
      ┌─────────┐     ┌─────────┐     ┌─────────┐
      │ Frontend │     │ Frontend │     │ Frontend │  (Next.js, static export or SSR)
      │  Pod 1  │     │  Pod 2  │     │  Pod N  │
      └────┬────┘     └────┬────┘     └────┬────┘
           │               │               │
           └───────────────┼───────────────┘
                           ▼
                    ┌─────────────┐
                    │  API        │
                    │  Gateway    │  (Kong/AWS API Gateway)
                    └──────┬──────┘
                           │
        ┌──────────────────┼──────────────────┐
        ▼                  ▼                  ▼
   ┌─────────┐        ┌─────────┐        ┌─────────┐
   │ Backend │        │ Backend │        │ Backend │  (FastAPI, horizontal scaling)
   │  Pod 1  │        │  Pod 2  │        │  Pod N  │
   └────┬────┘        └────┬────┘        └────┬────┘
        │                  │                  │
        └──────────────────┼──────────────────┘
                           ▼
              ┌────────────────────────┐
              │  PostgreSQL (Primary)  │  + Read Replicas
              │  Redis Cluster         │
              └────────────────────────┘
```

---

## 7. Scalability Considerations

| Component | Scaling Strategy |
|-----------|-----------------|
| Frontend | Static export + CDN, or Vercel/Netlify |
| Backend API | Horizontal (stateless), Kubernetes HPA |
| WebSocket | Sticky sessions or Redis PubSub for fan-out |
| Database | Read replicas, connection pooling (PgBouncer) |
| Redis | Cluster mode for cache, Sentinel for PubSub |
| AI Engine | GPU workers, batch inference, model serving (Triton) |
| Hardware Gateway | One per geographic zone, load balanced |

---

## 8. Monitoring & Observability

### 8.1 Metrics (Prometheus)

- **HTTP:** Request rate, latency (p50/p95/p99), error rate
- **Business:** Active vehicles, hazards/sec, speed warnings
- **System:** CPU, memory, disk, network
- **Database:** Connections, query latency, pool usage
- **Redis:** Memory, hit rate, connected clients

### 8.2 Logging

- **Structured JSON** (structlog)
- **Correlation IDs** across services
- **Levels:** DEBUG (dev), INFO (prod), WARN/ERROR (alerting)

### 8.3 Tracing (Future)

- **OpenTelemetry** integration
- **Distributed tracing** for API → DB → External calls

### 8.4 Alerting

- **Critical:** API down, DB down, high error rate
- **Warning:** High latency, queue backlog, disk space
- **Info:** New vehicle registered, hazard reported

---

## 9. Technology Decisions Log

| Decision | Date | Rationale | Alternatives Considered |
|----------|------|-----------|------------------------|
| Next.js App Router | 2024-12-14 | Modern React, Server Components, performance | Pages Router, Vite + React |
| FastAPI + SQLAlchemy 2.0 | 2024-12-14 | Async, type safety, performance, ecosystem | Flask, Django, NestJS |
| PostgreSQL | 2024-12-14 | ACID, JSON support, PostGIS ready, mature | MySQL, MongoDB, TimescaleDB |
| Redis | 2024-12-14 | PubSub, caching, session, rate limiting | RabbitMQ, Kafka, in-memory |
| Tailwind CSS | 2024-12-14 | Utility-first, dark mode, design system | CSS Modules, Styled Components |
| WebSockets (native) | 2024-12-14 | Bidirectional, low latency, V2V ready | Server-Sent Events, Socket.io |
| YOLO (Ultralytics) | 2024-12-14 | Real-time, good accuracy, active development | SSD, Faster R-CNN, DETR |
| ESP-NOW for V2V prototype | 2024-12-14 | Low cost, available hardware, no infrastructure | LoRa, WiFi Direct, C-V2X |

---

## 10. Future Extensibility

### 10.1 Plugin Points

- **Detection Models:** Swap YOLO for other architectures
- **Risk Algorithms:** Configurable weighting, pluggable factors
- **Map Providers:** Leaflet abstraction for Mapbox/Google Maps
- **Weather Providers:** Interface for multiple APIs
- **Hardware Protocols:** Gateway pattern for new device types

### 10.2 C-V2X Readiness

- **Message formats** aligned with SAE J2735 / ETSI CAM/DENM
- **Security framework** designed for certificate-based auth
- **Channel management** abstracted for DSRC/C-V2X coexistence
- **Gateway** translates between protocols

---

*This architecture document evolves with each build. Build agents must review before implementing new modules.*