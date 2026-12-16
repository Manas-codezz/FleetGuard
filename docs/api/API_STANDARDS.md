# ROADGUARD 360 - API Standards

**Version:** 1.0
**Last Updated:** 2024-12-14
**Status:** INITIALIZATION PHASE

---

## 1. API Design Principles

| Principle | Description |
|-----------|-------------|
| **RESTful** | Resource-oriented, standard HTTP methods |
| **Predictable** | Consistent naming, structure, error formats |
| **Versioned** | URL-based versioning (`/api/v1/`) |
| **Typed** | OpenAPI 3.1 spec, Pydantic validation |
| **Secure** | JWT auth, rate limiting, input validation |
| **Performant** | Pagination, filtering, caching headers |
| **Observable** | Request IDs, structured logging, metrics |

---

## 2. URL Structure

```
Base: https://api.roadguard360.com/api/v1/

Resources:
  /vehicles                    # Vehicle collection
  /vehicles/{id}               # Single vehicle (UUID)
  /vehicles/by-vehicle-id/{vid} # Single vehicle (human ID)
  /vehicles/{id}/telemetry     # Vehicle telemetry
  /vehicles/{id}/speed-history # Speed recommendations
  /vehicles/{id}/risk-history  # Risk assessments

  /telemetry/ingest            # Batch telemetry ingestion

  /speed/recommendation        # Get speed recommendation
  /speed/history               # Speed history (query params)

  /hazards                     # Hazard collection
  /hazards/{id}                # Single hazard
  /hazards/{id}/acknowledge    # Acknowledge hazard
  /hazards/{id}/resolve        # Resolve hazard

  /ai/detections               # AI detection results
  /ai/detections/{id}          # Single detection

  /risk/assessment             # Get risk assessment
  /risk/history                # Risk history

  /roads/segments              # Road segments
  /roads/segments/{id}         # Single segment
  /roads/infrastructure-reports # Infrastructure reports
  /roads/analytics             # Road analytics

  /authority/actions           # Authority actions

  /v2v/messages                # V2V messages
  /v2v/broadcast               # Broadcast V2V message

  /devices                     # Device management
  /devices/{id}                # Single device
  /devices/{id}/status         # Device status

  /simulation/config           # Simulation config
  /simulation/start            # Start simulation
  /simulation/stop             # Stop simulation
  /simulation/reset            # Reset simulation
```

---

## 3. HTTP Methods

| Method | Use Case | Idempotent |
|--------|----------|------------|
| `GET` | Retrieve resource(s) | Yes |
| `POST` | Create resource, complex queries | No |
| `PUT` | Full resource replacement | Yes |
| `PATCH` | Partial resource update | No |
| `DELETE` | Delete resource | Yes |

---

## 4. Request Standards

### 4.1 Headers

```http
Content-Type: application/json
Authorization: Bearer <jwt_token>
X-Request-ID: <uuid>           # Optional, auto-generated if missing
Accept: application/json
Accept-Language: en-US         # Optional
```

### 4.2 Query Parameters

| Parameter | Type | Description | Default |
|-----------|------|-------------|---------|
| `page` | integer | Page number (1-based) | 1 |
| `page_size` | integer | Items per page (max 100) | 20 |
| `sort` | string | Sort field, prefix `-` for desc | `-created_at` |
| `filter[field]` | string | Exact match filter | - |
| `filter[field][op]` | string | Operator: eq, ne, gt, gte, lt, lte, in, like | eq |
| `search` | string | Full-text search | - |

**Examples:**
```
GET /api/v1/vehicles?page=2&page_size=50&sort=-created_at
GET /api/v1/hazards?filter[type]=pedestrian&filter[severity]=high
GET /api/v1/telemetry/vehicle/{id}?start_time=2024-01-01T00:00:00Z&end_time=2024-01-02T00:00:00Z
```

### 4.3 Request Body

- **Content-Type:** `application/json`
- **Validation:** Pydantic models (strict)
- **Extra fields:** Rejected (forbid extra)

---

## 5. Response Standards

### 5.1 Success Envelope

```json
{
  "success": true,
  "data": { ... } | [ ... ],
  "meta": {
    "page": 1,
    "page_size": 20,
    "total": 100,
    "total_pages": 5
  }
}
```

### 5.2 Error Envelope

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request validation failed",
    "details": [
      {
        "field": "vehicle_id",
        "message": "Vehicle ID is required",
        "type": "value_error.missing"
      }
    ]
  }
}
```

### 5.3 HTTP Status Codes

| Code | Use Case |
|------|----------|
| `200` | Successful GET, PUT, PATCH |
| `201` | Successful POST (creation) |
| `204` | Successful DELETE (no content) |
| `400` | Bad request (malformed JSON) |
| `401` | Unauthorized (invalid/missing token) |
| `403` | Forbidden (insufficient permissions) |
| `404` | Not found |
| `409` | Conflict (duplicate resource) |
| `422` | Validation error (Pydantic) |
| `429` | Rate limited |
| `500` | Internal server error |
| `503` | Service unavailable |

---

## 6. Pagination

### 6.1 Request
```
GET /api/v1/vehicles?page=2&page_size=50
```

### 6.2 Response
```json
{
  "success": true,
  "data": [...],
  "meta": {
    "page": 2,
    "page_size": 50,
    "total": 123,
    "total_pages": 3
  }
}
```

### 6.3 Headers (Additional)
```
X-Total-Count: 123
X-Page: 2
X-Page-Size: 50
X-Total-Pages: 3
Link: <...page=1>; rel="first", <...page=3>; rel="last", <...page=3>; rel="next"
```

---

## 7. Filtering & Search

### 7.1 Standard Filters
```
GET /api/v1/hazards?filter[type]=pedestrian&filter[severity]=high
GET /api/v1/vehicles?filter[status]=active&filter[owner_id]=<uuid>
```

### 7.2 Advanced Operators
```
GET /api/v1/telemetry?filter[timestamp][gte]=2024-01-01T00:00:00Z
GET /api/v1/hazards?filter[confidence][gt]=0.8
GET /api/v1/vehicles?filter[vehicle_id][like]=RG-%
```

### 7.3 Full-Text Search
```
GET /api/v1/infrastructure-reports?search=pothole main street
```

---

## 8. Sorting

```
GET /api/v1/vehicles?sort=-created_at      # Descending (default)
GET /api/v1/vehicles?sort=vehicle_id       # Ascending
GET /api/v1/hazards?sort=-severity,created_at  # Multi-field
```

---

## 9. Error Codes

| Code | HTTP Status | Description |
|------|-------------|-------------|
| `VALIDATION_ERROR` | 422 | Request body/query validation failed |
| `AUTHENTICATION_REQUIRED` | 401 | Missing or invalid token |
| `AUTHENTICATION_EXPIRED` | 401 | Token expired |
| `PERMISSION_DENIED` | 403 | Insufficient role/permissions |
| `RESOURCE_NOT_FOUND` | 404 | Resource doesn't exist |
| `RESOURCE_CONFLICT` | 409 | Duplicate unique field |
| `RATE_LIMIT_EXCEEDED` | 429 | Too many requests |
| `INTERNAL_ERROR` | 500 | Unexpected server error |
| `SERVICE_UNAVAILABLE` | 503 | Dependency unavailable |
| `SIMULATION_NOT_RUNNING` | 400 | Simulation endpoint called while stopped |
| `DEVICE_OFFLINE` | 400 | Operation requires online device |
| `VEHICLE_INACTIVE` | 400 | Operation on inactive vehicle |

---

## 10. Authentication

### 10.1 JWT Token Structure
```json
{
  "sub": "<user_uuid>",
  "email": "user@example.com",
  "role": "driver",
  "vehicle_id": "<vehicle_uuid>",  // For driver role
  "iat": 1702560000,
  "exp": 1702561800
}
```

### 10.2 Token Endpoints
```
POST /api/v1/auth/login          # Email/password → access + refresh
POST /api/v1/auth/refresh        # Refresh token → new access token
POST /api/v1/auth/logout         # Invalidate refresh token
GET  /api/v1/auth/me             # Current user info
```

### 10.3 Role-Based Access

| Endpoint Pattern | Driver | Authority | Admin |
|-----------------|--------|-----------|-------|
| `/vehicles` (own) | R | R | RW |
| `/vehicles` (all) | - | R | RW |
| `/telemetry/ingest` (own) | W | W | W |
| `/hazards` | R | RW | RW |
| `/speed/recommendation` | R | R | R |
| `/roads/*` | R | RW | RW |
| `/authority/*` | - | RW | RW |
| `/devices` (own vehicle) | R | R | RW |
| `/simulation/*` | - | - | RW |

---

## 11. Rate Limiting

| Tier | Requests/Window | Window | Scope |
|------|-----------------|--------|-------|
| Default | 100 | 60 seconds | Per IP + User |
| Authenticated | 500 | 60 seconds | Per User |
| Telemetry Ingest | 1000 | 60 seconds | Per Vehicle |
| Simulation Control | 10 | 60 seconds | Per User |

**Headers:**
```
X-RateLimit-Limit: 100
X-RateLimit-Remaining: 95
X-RateLimit-Reset: 1702560060
Retry-After: 30  (on 429)
```

---

## 12. WebSocket API

### 12.1 Connection
```
WS  wss://api.roadguard360.com/ws
    ?token=<jwt>&channels=vehicle:123,hazards:global
```

### 12.2 Message Format
```json
{
  "event": "vehicle.telemetry",
  "timestamp": "2024-12-14T10:30:00Z",
  "payload": { ... }
}
```

### 12.3 Client Messages
```json
// Subscribe to channels
{ "action": "subscribe", "channels": ["vehicle:123", "hazards:global"] }

// Unsubscribe
{ "action": "unsubscribe", "channels": ["vehicle:123"] }

// Ping
{ "action": "ping" }

// Pong (server response)
{ "action": "pong", "timestamp": "2024-12-14T10:30:00Z" }
```

### 12.4 Server Events
| Event | Channel | Payload |
|-------|---------|---------|
| `vehicle.telemetry` | `vehicle:{id}` | `VehicleTelemetry` |
| `hazard.alert` | `hazards:global` | `{ hazard, affectedVehicles }` |
| `speed.warning` | `speed:warnings` | `{ vehicleId, recommendation }` |
| `v2v.message` | `v2v:broadcast` | `V2VMessage` |
| `device.status` | `devices:{id}` | `{ deviceId, status, lastSeen }` |
| `risk.assessment` | `risk:{vehicleId}` | `RiskAssessment` |

---

## 13. OpenAPI Documentation

- **Endpoint:** `/docs` (Swagger UI)
- **Schema:** `/api/v1/openapi.json`
- **ReDoc:** `/redoc`

### 13.1 Tags
| Tag | Description |
|-----|-------------|
| Vehicles | Vehicle registration and management |
| Telemetry | Real-time vehicle data ingestion |
| Speed Intelligence | Speed recommendations and violations |
| Hazards | Hazard detection and alerts |
| AI Detection | Computer vision results |
| Risk Assessment | Unified risk scoring |
| Road Segments | Road geometry and attributes |
| Infrastructure Reports | Issue reporting and tracking |
| Authority Actions | Authority workflow management |
| V2V Communication | Vehicle-to-vehicle messaging |
| Device Management | Hardware device registry |
| Simulation | Development simulation control |
| Health | System health checks |

---

## 14. Versioning Policy

- **URL versioning:** `/api/v1/`, `/api/v2/`
- **Breaking changes:** New major version
- **Additions:** Same version (backward compatible)
- **Deprecation:** 6 months notice, `Deprecation` header
- **Sunset:** `Sunset` header with date

---

## 15. Testing Standards

### 15.1 Test Categories
| Type | Tool | Coverage Target |
|------|------|-----------------|
| Unit | pytest | 80% business logic |
| Integration | pytest + Testcontainers | All endpoints |
| Contract | pytest + schemathesis | OpenAPI compliance |
| Load | locust | 1000 RPS baseline |

### 15.2 Test Naming
```
test_<module>_<endpoint>_<scenario>_<expected>
test_vehicles_create_duplicate_returns_409
test_telemetry_ingest_invalid_vehicle_returns_404
test_speed_recommendation_curve_reduces_speed
```

---

## 16. Changelog

| Version | Date | Changes |
|---------|------|---------|
| 1.0 | 2024-12-14 | Initial API standards |

---

*All API implementations must comply with these standards. Deviations require Master Agent approval.*