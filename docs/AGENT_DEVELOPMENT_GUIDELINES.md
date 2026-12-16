# ROADGUARD 360 - Agent Development Guidelines

**Version:** 1.0
**Last Updated:** 2024-12-14
**Status:** INITIALIZATION PHASE

---

## Purpose

This document defines how specialized build agents (AI or human) must work on the ROADGUARD 360 project to ensure architectural consistency, avoid conflicts, and enable seamless integration.

**MANDATORY:** Every build agent MUST read and follow these guidelines before starting any work.

---

## 1. Pre-Work Checklist

Before writing ANY code, every agent MUST:

- [ ] Read `docs/PROJECT_CONTEXT.md` - Complete project understanding
- [ ] Read `docs/MASTER_PROJECT_STATUS.md` - Current progress and blockers
- [ ] Read `docs/architecture/SYSTEM_ARCHITECTURE.md` - Technical architecture
- [ ] Read `docs/architecture/DATABASE_DESIGN.md` - Database schema
- [ ] Read `docs/architecture/SHARED_DATA_CONTRACTS.md` - All shared types
- [ ] Read `docs/api/API_STANDARDS.md` - API conventions
- [ ] Review the specific build requirements in PROJECT_CONTEXT.md
- [ ] Confirm understanding with Master Agent (if unclear)

---

## 2. Folder Ownership

Each build has designated folder ownership. Agents must **only** modify their assigned folders unless explicitly coordinated.

| Build | Owned Folders | Shared (Read/Extend Only) |
|-------|---------------|---------------------------|
| **Build 1** | `frontend/app/(dashboard)/`, `backend/app/api/v1/routes/vehicles.py`, `backend/app/api/v1/routes/telemetry.py`, `backend/app/services/vehicle_service.py`, `backend/app/services/telemetry_service.py`, `database/migrations/versions/*_create_*.py` | `frontend/types/`, `backend/app/schemas/`, `backend/app/models/`, `backend/app/core/` |
| **Build 2** | `frontend/app/(dashboard)/driver/speed/`, `backend/app/api/v1/routes/speed.py`, `backend/app/services/speed_service.py`, `backend/app/engines/speed_engine.py`, `backend/app/engines/curve_engine.py`, `database/migrations/versions/*_speed_*.py` | `frontend/types/`, `backend/app/schemas/speed.py`, `backend/app/models/road_segment.py` |
| **Build 3** | `frontend/app/(dashboard)/driver/hazards/`, `ai-engine/`, `backend/app/api/v1/routes/hazards.py`, `backend/app/api/v1/routes/ai_detection.py`, `backend/app/services/hazard_service.py`, `backend/app/integrations/ai_detection.py` | `frontend/types/`, `backend/app/schemas/hazard.py`, `backend/app/schemas/ai_detection.py` |
| **Build 4** | `frontend/app/(dashboard)/authority/`, `backend/app/api/v1/routes/roads.py`, `backend/app/api/v1/routes/infrastructure.py`, `backend/app/api/v1/routes/authority.py`, `backend/app/services/road_service.py`, `backend/app/services/infrastructure_service.py` | `frontend/types/`, `backend/app/schemas/road.py`, `backend/app/schemas/infrastructure.py` |
| **Build 5** | `hardware-bridge/`, `backend/app/api/v1/routes/v2v.py`, `backend/app/api/v1/routes/devices.py`, `backend/app/services/v2v_service.py`, `backend/app/engines/fusion_engine.py`, `backend/app/integrations/hardware_gateway.py` | `frontend/types/`, `backend/app/schemas/v2v.py`, `backend/app/schemas/device.py` |

### Shared Folders (All Builds Can Extend)

| Folder | Purpose | Coordination Required |
|--------|---------|----------------------|
| `frontend/types/` | Shared TypeScript types | **YES** - Master Agent approval |
| `backend/app/schemas/` | Shared Pydantic schemas | **YES** - Master Agent approval |
| `backend/app/models/` | SQLAlchemy models | **YES** - Master Agent approval |
| `backend/app/core/` | Core infrastructure | **NO** - Master Agent only |
| `database/migrations/` | Alembic migrations | **YES** - Sequential, no conflicts |
| `docs/architecture/` | Architecture docs | **YES** - Update relevant sections |

---

## 3. Development Workflow

### 3.1 Branch Strategy

```
main (protected)
  │
  ├── build-1/foundation (Build 1 agent)
  ├── build-2/speed-intelligence (Build 2 agent)
  ├── build-3/ai-detection (Build 3 agent)
  ├── build-4/road-intelligence (Build 4 agent)
  └── build-5/v2v-integration (Build 5 agent)
```

### 3.2 Commit Conventions

```
<type>(<scope>): <subject>

<body>

<footer>
```

**Types:** `feat`, `fix`, `docs`, `refactor`, `test`, `chore`, `build`

**Scopes:** `vehicles`, `telemetry`, `speed`, `hazards`, `ai`, `risk`, `roads`, `infra`, `authority`, `v2v`, `devices`, `sim`, `shared`, `config`

**Examples:**
```
feat(vehicles): add vehicle registration endpoint
fix(telemetry): handle batch ingest validation error
docs(shared): update HazardEvent contract for Build 3
refactor(speed): extract curve calculation to engine
test(hazards): add integration tests for hazard CRUD
```

### 3.3 Pull Request Process

1. **Agent creates PR** against `main` with build branch
2. **Master Agent reviews** for:
   - Contract compliance
   - Architectural consistency
   - No unauthorized folder modifications
   - Test coverage
   - Documentation updates
3. **Integration test** in staging (Build 5 responsibility)
4. **Merge** after approval

---

## 4. Code Standards

### 4.1 Frontend (TypeScript/React)

| Rule | Standard |
|------|----------|
| **Language** | TypeScript 5+ (strict mode) |
| **Framework** | Next.js 14 App Router |
| **Styling** | Tailwind CSS + CSS Variables |
| **State** | React Query (server), Zustand (client) |
| **Forms** | React Hook Forms + Zod |
| **Components** | Functional, typed props, default exports |
| **Naming** | PascalCase (components), camelCase (hooks/utils) |
| **Files** | `ComponentName.tsx`, `useHookName.ts`, `utilityName.ts` |

**Component Template:**
```tsx
// components/vehicle/VehicleCard.tsx
import { Vehicle } from '@/types';

interface VehicleCardProps {
  vehicle: Vehicle;
  onSelect?: (id: string) => void;
}

export function VehicleCard({ vehicle, onSelect }: VehicleCardProps) {
  // Implementation
}
```

### 4.2 Backend (Python/FastAPI)

| Rule | Standard |
|------|----------|
| **Language** | Python 3.11+ |
| **Framework** | FastAPI 0.110+ |
| **ORM** | SQLAlchemy 2.0 (async) |
| **Validation** | Pydantic 2.7+ |
| **Testing** | pytest + pytest-asyncio |
| **Formatting** | Ruff + Black (line-length 100) |
| **Type Checking** | mypy (strict) |
| **Naming** | snake_case (functions/vars), PascalCase (classes) |
| **Files** | `snake_case.py` |

**Route Template:**
```python
# app/api/v1/routes/vehicles.py
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.schemas.vehicle import VehicleCreate, VehicleRead, VehicleListResponse
from app.services.vehicle_service import VehicleService

router = APIRouter()

@router.post("", response_model=VehicleRead, status_code=status.HTTP_201_CREATED)
async def create_vehicle(
    vehicle_data: VehicleCreate,
    db: AsyncSession = Depends(get_db),
):
    service = VehicleService(db)
    return await service.create(vehicle_data)
```

### 4.3 Database

| Rule | Standard |
|------|----------|
| **Migrations** | Alembic, one change per migration |
| **Naming** | snake_case tables, snake_case columns |
| **PK** | UUID (gen_random_uuid()) |
| **FK** | Explicit, CASCADE/SET NULL as appropriate |
| **Indexes** | Explicit for query patterns |
| **JSONB** | For flexible metadata, validated in schemas |

---

## 5. Shared Contract Compliance

### 5.1 Adding New Types

**Process:**
1. Add to `frontend/types/index.ts` (TypeScript)
2. Add to `backend/app/schemas/<domain>.py` (Pydantic)
3. Update `docs/architecture/SHARED_DATA_CONTRACTS.md`
4. Master Agent reviews and approves
5. All builds pull latest contracts

### 5.2 Type Mapping Reference

| Concept | TypeScript | Pydantic | SQLAlchemy | PostgreSQL |
|---------|------------|----------|------------|------------|
| UUID | `UUID` (branded) | `UUID` | `PG_UUID(as_uuid=True)` | `UUID` |
| Timestamp | `Timestamp` (branded string) | `datetime` | `DateTime(timezone=True)` | `TIMESTAMPTZ` |
| Enum | `enum` (string) | `Enum` | `String` + check | `VARCHAR` + check |
| JSON | `Record<string, unknown>` | `Dict[str, Any]` | `JSONB` | `JSONB` |
| Array | `Type[]` | `List[Type]` | `ARRAY` or JSONB | `JSONB` |
| Optional | `Type?` | `Optional[Type]` | `nullable=True` | `NULL` |

### 5.3 Forbidden Patterns

- ❌ Duplicating types in build-specific folders
- ❌ Using `any` in TypeScript (use `unknown` or proper types)
- ❌ Using `Any` in Pydantic without justification
- ❌ Modifying shared enums without Master Agent approval
- ❌ Adding fields to shared types without version bump

---

## 6. Testing Requirements

### 6.1 Minimum Coverage

| Layer | Target | Tool |
|-------|--------|------|
| Business Logic (services/engines) | 90% | pytest |
| API Routes | 80% | pytest + httpx |
| Database Models | 70% | pytest |
| Frontend Components | 70% | Vitest + React Testing Library |
| Integration (full flows) | Key paths | pytest + Testcontainers |

### 6.2 Test Organization

```
backend/tests/
├── unit/
│   ├── test_vehicle_service.py
│   ├── test_speed_engine.py
│   └── test_risk_engine.py
├── integration/
│   ├── test_vehicles_api.py
│   ├── test_telemetry_api.py
│   └── test_hazards_api.py
└── fixtures/
    ├── vehicles.py
    └── telemetry.py
```

### 6.3 Test Data

- Use `faker` for realistic test data
- Fixtures in `tests/fixtures/`
- No hardcoded IDs in tests
- Clean database per test (transaction rollback)

---

## 7. Documentation Requirements

### 7.1 Per-Build Documentation

Each build MUST produce:

| Document | Location | Content |
|----------|----------|---------|
| Build Completion Report | `docs/build-reports/build-<N>-report.md` | What was built, APIs added, contracts changed, testing done, known issues |
| API Documentation | Auto-generated | OpenAPI spec (verified) |
| Architecture Decisions | `docs/architecture/ADR-<N>-<topic>.md` | Significant decisions with rationale |
| Integration Guide | `docs/integration/build-<N>-integration.md` | How other builds integrate with this |

### 7.2 Code Documentation

- **Public APIs:** Docstrings (Google style for Python, JSDoc for TS)
- **Complex Logic:** Inline comments explaining "why"
- **Contracts:** Type/interface comments with examples

---

## 8. Integration Rules

### 8.1 Cross-Build Communication

| Scenario | Method |
|----------|--------|
| Build A needs Build B's API | Use shared contracts, call via service layer |
| Build A needs Build B's data | Define clear API contract, no direct DB access |
| Build A modifies Build B's schema | **FORBIDDEN** - Request via Master Agent |
| Build A needs new shared type | Propose in build report, Master Agent approves |

### 8.2 Shared Service Pattern

```python
# backend/app/services/__init__.py
# Services expose clean interfaces for other builds

class HazardService:
    async def create_hazard(self, data: HazardCreate) -> HazardRead:
        ...

    async def get_active_hazards(self, bounds: MapBounds) -> List[HazardRead]:
        ...

# Other builds import and use:
from app.services.hazard_service import HazardService
```

### 8.3 Event-Driven Integration

For real-time cross-build communication:

```python
# backend/app/core/events.py
from enum import Enum

class EventType(str, Enum):
    HAZARD_CREATED = "hazard.created"
    SPEED_VIOLATION = "speed.violation"
    VEHICLE_EMERGENCY = "vehicle.emergency"
    RISK_LEVEL_CHANGED = "risk.changed"

# Builds publish events:
await event_bus.publish(EventType.HAZARD_CREATED, hazard_data)

# Other builds subscribe:
event_bus.subscribe(EventType.HAZARD_CREATED, handle_hazard)
```

---

## 9. Simulation & Hardware Boundaries

### 9.1 Simulation Data

All simulated data MUST include:
```python
source: DataSource.SIMULATED
is_simulated: true
```

**Never** mix simulated and hardware data without explicit labeling.

### 9.2 Hardware Abstraction

Hardware communication MUST go through:
```
Hardware → Gateway Service → Backend API
```

**Never** direct hardware-to-frontend or hardware-to-database.

### 9.3 ESP-NOW Protocol (Build 5)

- Binary protocol defined in `hardware-bridge/protocols/`
- Gateway handles encryption/decryption
- Message formats aligned with `V2VMessage` contract
- **NOT** C-V2X / AIS-230 compliant (prototype only)

---

## 10. Security Checklist

Every build MUST address:

- [ ] Input validation (Pydantic schemas)
- [ ] SQL injection prevention (SQLAlchemy ORM)
- [ ] XSS prevention (React auto-escaping)
- [ ] CSRF protection (SameSite cookies, JWT in headers)
- [ ] Rate limiting (per endpoint)
- [ ] AuthZ checks (role-based, resource ownership)
- [ ] Secrets in env vars only (never in code)
- [ ] Audit logging for write operations
- [ ] PII minimization (no unnecessary personal data)

---

## 11. Performance Guidelines

| Area | Guideline |
|------|-----------|
| Database | Use `selectinload` for relationships, paginate all lists |
| API | Response < 200ms (p95), use Redis caching |
| Frontend | Code splitting, lazy loading, React Query caching |
| WebSocket | Heartbeat 30s, compress messages, batch updates |
| AI Engine | Batch inference, GPU utilization, model caching |

---

## 12. Build-Specific Guidelines

### Build 1: Foundation
- Establish all shared patterns
- No business logic in routes
- Comprehensive test setup
- CI/CD pipeline

### Build 2: Speed Intelligence
- Pure functions in engines (testable)
- Configurable speed factors
- Clear separation: data → engine → API

### Build 3: AI Detection
- Model versioning from start
- Confidence thresholds configurable
- Fallback for model failures
- Detection metadata comprehensive

### Build 4: Road Intelligence
- Map components reusable
- Report workflow state machine
- Analytics pre-aggregated

### Build 5: V2V Integration
- Gateway as separate service
- Protocol parsing well-tested
- Fusion engine pluggable
- End-to-end integration tests

---

## 13. Emergency Procedures

| Situation | Action |
|-----------|--------|
| Contract conflict detected | Stop work, escalate to Master Agent |
| Breaking change needed | Document in build report, Master Agent coordinates |
| Integration test fails | Both build agents debug together |
| Security vulnerability found | Immediate fix, notify Master Agent |
| Performance regression | Profile, optimize, document |

---

## 14. Sign-Off

By starting work on a build, the agent acknowledges:

> "I have read and understood `docs/PROJECT_CONTEXT.md`, `docs/MASTER_PROJECT_STATUS.md`, `docs/architecture/SYSTEM_ARCHITECTURE.md`, `docs/architecture/DATABASE_DESIGN.md`, `docs/architecture/SHARED_DATA_CONTRACTS.md`, `docs/api/API_STANDARDS.md`, and this document. I will follow all guidelines, respect folder ownership, maintain contract compliance, and coordinate with Master Agent for any architectural changes."

---

## 15. Changelog

| Version | Date | Changes |
|---------|------|---------|
| 1.0 | 2024-12-14 | Initial guidelines |

---

*These guidelines are binding. Violations will result in build rejection and rework.*