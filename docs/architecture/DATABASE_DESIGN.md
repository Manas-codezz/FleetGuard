# ROADGUARD 360 - Database Design

**Version:** 1.0
**Last Updated:** 2024-12-14
**Status:** INITIALIZATION PHASE

---

## 1. Entity Relationship Diagram

```
┌─────────────────┐       ┌──────────────────────┐
│    vehicles     │       │  vehicle_telemetry   │
├─────────────────┤       ├──────────────────────┤
│ id (PK)         │◄──────│ id (PK)              │
│ vehicle_id (UK) │       │ vehicle_id (FK)      │
│ license_plate   │       │ timestamp            │
│ vehicle_type    │       │ location (JSON)      │
│ owner_id (FK)   │       │ speed_kph            │
│ status          │       │ heading              │
│ capabilities    │       │ acceleration (JSON)  │
│ last_known_loc  │       │ engine_rpm           │
│ last_seen_at    │       │ fuel_level           │
│ metadata (JSON) │       │ brake_applied        │
│ created_at      │       │ turn_signal          │
│ updated_at      │       │ source               │
└─────────────────┘       │ is_simulated         │
                          │ created_at           │
                          │ updated_at           │
                          └──────────────────────┘
                                   │
                                   ▼
┌─────────────────┐       ┌──────────────────────┐
│   users         │       │     hazards          │
├─────────────────┤       ├──────────────────────┤
│ id (PK)         │       │ id (PK)              │
│ email (UK)      │       │ hazard_id (UK)       │
│ password_hash   │       │ type                 │
│ full_name       │       │ severity             │
│ role            │       │ location (JSON)      │
│ is_active       │       │ road_segment_id (FK) │
│ created_at      │       │ detected_by (FK)     │
│ updated_at      │       │ detection_method     │
└─────────────────┘       │ description          │
                          │ confidence           │
                          │ metadata (JSON)      │
                          │ status               │
                          │ expires_at           │
                          │ created_at           │
                          │ updated_at           │
                          └──────────────────────┘
                                   │
               ┌───────────────────┼───────────────────┐
               ▼                   ▼                   ▼
┌──────────────────────┐ ┌──────────────────┐ ┌──────────────────────┐
│   ai_detections      │ │  speed_recs      │ │   risk_assessments   │
├──────────────────────┤ ├──────────────────┤ ├──────────────────────┤
│ id (PK)              │ │ id (PK)          │ │ id (PK)              │
│ detection_id (UK)    │ │ vehicle_id (FK)  │ │ vehicle_id (FK)      │
│ vehicle_id (FK)      │ │ road_segment_id  │ │ location (JSON)      │
│ camera_id (FK)       │ │ location (JSON)  │ │ road_segment_id (FK) │
│ timestamp            │ │ current_speed    │ │ overall_risk_level   │
│ image_url            │ │ recommended_speed│ │ risk_score           │
│ detections (JSON)    │ │ posted_limit     │ │ factors (JSON)       │
│ processing_time_ms   │ │ factors (JSON)   │ │ valid_until          │
│ model_version        │ │ risk_level       │ │ recommended_actions  │
│ source               │ │ valid_until      │ │ created_at           │
│ created_at           │ │ source           │ │ updated_at           │
│ updated_at           │ │ created_at       │ └──────────────────────┘
└──────────────────────┘ │ updated_at       │
                         └──────────────────┘
               ▲                   ▲
               │                   │
               │                   │
┌──────────────────────┐ ┌──────────────────────┐
│  road_segments       │ │ infrastructure_reports│
├──────────────────────┤ ├──────────────────────┤
│ id (PK)              │ │ id (PK)              │
│ name                 │ │ report_id (UK)       │
│ geometry (JSON)      │ │ type                 │
│ length_meters        │ │ severity             │
│ speed_limit_kph      │ │ location (JSON)      │
│ road_class           │ │ road_segment_id (FK) │
│ lanes                │ │ reported_by (FK)     │
│ is_two_way           │ │ description          │
│ surface_type         │ │ images (JSON)        │
│ curvature (JSON)     │ │ status               │
│ metadata (JSON)      │ │ assigned_to (FK)     │
│ created_at           │ │ verified_at          │
│ updated_at           │ │ verified_by (FK)     │
└──────────────────────┘ │ resolved_at          │
                         │ resolution_notes     │
                         │ metadata (JSON)      │
                         │ created_at           │
                         │ updated_at           │
                         └──────────────────────┘
                                   │
                                   ▼
                         ┌──────────────────────┐
                         │   authority_actions  │
                         ├──────────────────────┤
                         │ id (PK)              │
                         │ action_id (UK)       │
                         │ type                 │
                         │ title                │
                         │ description          │
                         │ location (JSON)      │
                         │ road_segment_id (FK) │
                         │ related_report_id    │
                         │ requested_by (FK)    │
                         │ status               │
                         │ priority             │
                         │ approved_by (FK)     │
                         │ approved_at          │
                         │ completed_at         │
                         │ metadata (JSON)      │
                         │ created_at           │
                         │ updated_at           │
                         └──────────────────────┘
                                   │
                                   ▼
┌──────────────────────┐ ┌──────────────────────┐
│      v2v_messages    │ │       devices        │
├──────────────────────┤ ├──────────────────────┤
│ id (PK)              │ │ id (PK)              │
│ message_id (UK)      │ │ device_id (UK)       │
│ message_type         │ │ device_type          │
│ sender_vehicle_id(FK)│ │ vehicle_id (FK)      │
│ recipient_vehicle_id │ │ status               │
│ location (JSON)      │ │ firmware_version     │
│ payload (JSON)       │ │ last_heartbeat_at    │
│ priority             │ │ configuration (JSON) │
│ ttl                  │ │ metadata (JSON)      │
│ hop_count            │ │ created_at           │
│ is_encrypted         │ │ updated_at           │
│ source               │ └──────────────────────┘
│ created_at           │
│ updated_at           │
└──────────────────────┘
```

---

## 2. Table Definitions

### 2.1 Core Tables (Build 1)

#### `users`
```sql
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    full_name VARCHAR(255),
    role VARCHAR(20) NOT NULL DEFAULT 'driver',  -- driver, authority, admin
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_role ON users(role);
```

#### `vehicles`
```sql
CREATE TABLE vehicles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    vehicle_id VARCHAR(50) UNIQUE NOT NULL,  -- Human-readable: RG-001
    license_plate VARCHAR(20),
    vehicle_type VARCHAR(20) NOT NULL DEFAULT 'car',
    owner_id UUID REFERENCES users(id) ON DELETE SET NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'active',  -- active, inactive, emergency, maintenance
    capabilities JSONB NOT NULL DEFAULT '{}',
    last_known_location JSONB,
    last_seen_at TIMESTAMPTZ,
    metadata JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_vehicles_vehicle_id ON vehicles(vehicle_id);
CREATE INDEX idx_vehicles_owner_id ON vehicles(owner_id);
CREATE INDEX idx_vehicles_status ON vehicles(status);
CREATE INDEX idx_vehicles_last_seen ON vehicles(last_seen_at);
```

#### `vehicle_telemetry`
```sql
CREATE TABLE vehicle_telemetry (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    vehicle_id UUID NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
    timestamp TIMESTAMPTZ NOT NULL,
    location JSONB NOT NULL,  -- GeoJSON Point: {type: "Point", coordinates: [lon, lat]}
    speed_kph DOUBLE PRECISION NOT NULL,
    heading DOUBLE PRECISION NOT NULL,
    acceleration JSONB,  -- {x, y, z} in m/s²
    engine_rpm INTEGER,
    fuel_level DOUBLE PRECISION,
    brake_applied BOOLEAN NOT NULL DEFAULT false,
    turn_signal VARCHAR(10),  -- left, right, hazard, none
    source VARCHAR(20) NOT NULL DEFAULT 'simulated',
    is_simulated BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_telemetry_vehicle_timestamp ON vehicle_telemetry(vehicle_id, timestamp DESC);
CREATE INDEX idx_telemetry_timestamp ON vehicle_telemetry(timestamp DESC);
CREATE INDEX idx_telemetry_source ON vehicle_telemetry(source);
```

### 2.2 Road Intelligence Tables (Build 2, 4)

#### `road_segments`
```sql
CREATE TABLE road_segments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(255) NOT NULL,
    geometry JSONB NOT NULL,  -- GeoJSON LineString
    length_meters DOUBLE PRECISION NOT NULL,
    speed_limit_kph INTEGER NOT NULL,
    road_class VARCHAR(20) NOT NULL,  -- highway, arterial, collector, local, rural
    lanes INTEGER NOT NULL DEFAULT 2,
    is_two_way BOOLEAN NOT NULL DEFAULT true,
    surface_type VARCHAR(20) NOT NULL DEFAULT 'asphalt',
    curvature JSONB,  -- {max_curvature, avg_curvature, sharp_curves: [...]}
    metadata JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_road_segments_class ON road_segments(road_class);
```

#### `hazards`
```sql
CREATE TABLE hazards (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    hazard_id VARCHAR(50) UNIQUE NOT NULL,  -- Human-readable: HAZ-2024-001234
    type VARCHAR(30) NOT NULL,  -- vehicle, pedestrian, bicycle, motorcycle, animal, road_debris, pothole, fallen_object, construction, weather_hazard, poor_visibility, sharp_curve, other
    severity VARCHAR(20) NOT NULL,  -- low, medium, high, critical
    location JSONB NOT NULL,  -- GeoJSON Point
    road_segment_id UUID REFERENCES road_segments(id) ON DELETE SET NULL,
    detected_by UUID NOT NULL REFERENCES vehicles(id),
    detection_method VARCHAR(20) NOT NULL,  -- simulated, hardware, user_report, authority, ai_detection, v2v
    description TEXT,
    confidence DOUBLE PRECISION NOT NULL DEFAULT 1.0,
    metadata JSONB NOT NULL DEFAULT '{}',
    status VARCHAR(20) NOT NULL DEFAULT 'active',  -- active, acknowledged, resolved, expired
    expires_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_hazards_location ON hazards USING GIST ((location->>'coordinates')::geometry(Point, 4326));
CREATE INDEX idx_hazards_type ON hazards(type);
CREATE INDEX idx_hazards_severity ON hazards(severity);
CREATE INDEX idx_hazards_status ON hazards(status);
CREATE INDEX idx_hazards_expires ON hazards(expires_at);
CREATE INDEX idx_hazards_detected_by ON hazards(detected_by);
```

### 2.3 AI Detection Tables (Build 3)

#### `ai_detections`
```sql
CREATE TABLE ai_detections (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    detection_id VARCHAR(50) UNIQUE NOT NULL,
    vehicle_id UUID NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
    camera_id UUID REFERENCES devices(id) ON DELETE SET NULL,
    timestamp TIMESTAMPTZ NOT NULL,
    image_url VARCHAR(500),
    detections JSONB NOT NULL DEFAULT '[]',  -- Array of DetectionResult objects
    processing_time_ms INTEGER NOT NULL,
    model_version VARCHAR(50) NOT NULL,
    source VARCHAR(20) NOT NULL DEFAULT 'simulated',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_ai_detections_vehicle_timestamp ON ai_detections(vehicle_id, timestamp DESC);
CREATE INDEX idx_ai_detections_camera ON ai_detections(camera_id);
CREATE INDEX idx_ai_detections_model ON ai_detections(model_version);
```

### 2.4 Speed & Risk Tables (Build 2, 5)

#### `speed_recommendations`
```sql
CREATE TABLE speed_recommendations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    vehicle_id UUID NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
    road_segment_id UUID REFERENCES road_segments(id) ON DELETE SET NULL,
    location JSONB NOT NULL,
    current_speed_kph DOUBLE PRECISION NOT NULL,
    recommended_speed_kph DOUBLE PRECISION NOT NULL,
    posted_speed_limit_kph INTEGER NOT NULL,
    factors JSONB NOT NULL DEFAULT '[]',  -- Array of SpeedFactor objects
    risk_level VARCHAR(20) NOT NULL,  -- safe, caution, warning, danger
    valid_until TIMESTAMPTZ NOT NULL,
    source VARCHAR(20) NOT NULL DEFAULT 'simulated',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_speed_rec_vehicle ON speed_recommendations(vehicle_id, created_at DESC);
CREATE INDEX idx_speed_rec_risk ON speed_recommendations(risk_level);
```

#### `risk_assessments`
```sql
CREATE TABLE risk_assessments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    vehicle_id UUID NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
    location JSONB NOT NULL,
    road_segment_id UUID REFERENCES road_segments(id) ON DELETE SET NULL,
    overall_risk_level VARCHAR(20) NOT NULL,  -- safe, caution, warning, danger
    risk_score INTEGER NOT NULL,  -- 0-100
    factors JSONB NOT NULL DEFAULT '[]',  -- Array of RiskFactor objects
    valid_until TIMESTAMPTZ NOT NULL,
    recommended_actions JSONB NOT NULL DEFAULT '[]',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_risk_vehicle ON risk_assessments(vehicle_id, created_at DESC);
CREATE INDEX idx_risk_level ON risk_assessments(overall_risk_level);
```

### 2.5 Authority Tables (Build 4)

#### `infrastructure_reports`
```sql
CREATE TABLE infrastructure_reports (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    report_id VARCHAR(50) UNIQUE NOT NULL,  -- INF-2024-001234
    type VARCHAR(30) NOT NULL,  -- pothole, damaged_sign, missing_reflector, broken_streetlight, damaged_barrier, poor_road_markings, dangerous_curve, blocked_drainage, eroded_shoulder, other
    severity VARCHAR(20) NOT NULL,  -- low, medium, high, critical
    location JSONB NOT NULL,
    road_segment_id UUID REFERENCES road_segments(id) ON DELETE SET NULL,
    reported_by UUID NOT NULL REFERENCES users(id),
    description TEXT NOT NULL,
    images JSONB NOT NULL DEFAULT '[]',  -- Array of image URLs
    status VARCHAR(20) NOT NULL DEFAULT 'reported',  -- reported, verified, assigned, in_progress, resolved, rejected
    assigned_to UUID REFERENCES users(id) ON DELETE SET NULL,
    verified_at TIMESTAMPTZ,
    verified_by UUID REFERENCES users(id) ON DELETE SET NULL,
    resolved_at TIMESTAMPTZ,
    resolution_notes TEXT,
    metadata JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_infra_reports_status ON infrastructure_reports(status);
CREATE INDEX idx_infra_reports_type ON infrastructure_reports(type);
CREATE INDEX idx_infra_reports_assigned ON infrastructure_reports(assigned_to);
CREATE INDEX idx_infra_reports_location ON infrastructure_reports USING GIST ((location->>'coordinates')::geometry(Point, 4326));
```

#### `authority_actions`
```sql
CREATE TABLE authority_actions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    action_id VARCHAR(50) UNIQUE NOT NULL,
    type VARCHAR(30) NOT NULL,  -- speed_limit_change, road_closure, signage_update, maintenance_request, hazard_mitigation, curve_warning_install, other
    title VARCHAR(255) NOT NULL,
    description TEXT,
    location JSONB NOT NULL,
    road_segment_id UUID REFERENCES road_segments(id) ON DELETE SET NULL,
    related_report_id UUID REFERENCES infrastructure_reports(id) ON DELETE SET NULL,
    requested_by UUID NOT NULL REFERENCES users(id),
    status VARCHAR(20) NOT NULL DEFAULT 'pending',  -- pending, approved, rejected, completed
    priority VARCHAR(20) NOT NULL DEFAULT 'medium',  -- low, medium, high, urgent
    approved_by UUID REFERENCES users(id) ON DELETE SET NULL,
    approved_at TIMESTAMPTZ,
    completed_at TIMESTAMPTZ,
    metadata JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_authority_actions_status ON authority_actions(status);
CREATE INDEX idx_authority_actions_requested ON authority_actions(requested_by);
```

### 2.6 V2V & Device Tables (Build 5)

#### `v2v_messages`
```sql
CREATE TABLE v2v_messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    message_id VARCHAR(50) UNIQUE NOT NULL,
    message_type VARCHAR(30) NOT NULL,  -- heartbeat, hazard_alert, emergency_brake, speed_warning, lane_change, intersection_warning, weather_alert
    sender_vehicle_id UUID NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
    recipient_vehicle_id UUID REFERENCES vehicles(id) ON DELETE SET NULL,  -- NULL = broadcast
    location JSONB NOT NULL,
    payload JSONB NOT NULL DEFAULT '{}',
    priority VARCHAR(20) NOT NULL DEFAULT 'normal',  -- low, normal, high, critical
    ttl INTEGER NOT NULL DEFAULT 3,
    hop_count INTEGER NOT NULL DEFAULT 0,
    is_encrypted BOOLEAN NOT NULL DEFAULT false,
    source VARCHAR(20) NOT NULL DEFAULT 'simulated',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_v2v_sender ON v2v_messages(sender_vehicle_id, created_at DESC);
CREATE INDEX idx_v2v_recipient ON v2v_messages(recipient_vehicle_id, created_at DESC);
CREATE INDEX idx_v2v_type ON v2v_messages(message_type);
```

#### `devices`
```sql
CREATE TABLE devices (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    device_id VARCHAR(50) UNIQUE NOT NULL,
    device_type VARCHAR(30) NOT NULL,  -- esp32_vehicle_a, esp32_vehicle_b, esp32_cam, gps_module, roadside_sensor, gateway
    vehicle_id UUID REFERENCES vehicles(id) ON DELETE SET NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'offline',  -- online, offline, error, maintenance
    firmware_version VARCHAR(50) NOT NULL,
    last_heartbeat_at TIMESTAMPTZ,
    configuration JSONB NOT NULL DEFAULT '{}',
    metadata JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_devices_vehicle ON devices(vehicle_id);
CREATE INDEX idx_devices_type ON devices(device_type);
CREATE INDEX idx_devices_status ON devices(status);
```

---

## 3. Indexing Strategy

| Table | Index | Purpose |
|-------|-------|---------|
| vehicles | vehicle_id (UK) | Fast lookup by human-readable ID |
| vehicles | owner_id | User's vehicles |
| vehicles | status | Filter active/inactive |
| vehicle_telemetry | (vehicle_id, timestamp DESC) | Latest telemetry per vehicle |
| vehicle_telemetry | timestamp | Time-range queries |
| vehicle_telemetry | source | Simulated vs hardware |
| hazards | location (GIST) | Spatial queries (PostGIS) |
| hazards | type, severity | Filtering |
| hazards | status | Active hazards |
| hazards | expires_at | Cleanup expired |
| ai_detections | (vehicle_id, timestamp) | Vehicle detection history |
| speed_recommendations | (vehicle_id, created_at) | Speed history |
| risk_assessments | (vehicle_id, created_at) | Risk history |
| infrastructure_reports | status | Workflow queries |
| infrastructure_reports | location (GIST) | Spatial queries |
| v2v_messages | (sender, created_at) | Sender history |
| v2v_messages | (recipient, created_at) | Received messages |
| devices | vehicle_id | Vehicle's devices |
| devices | status | Online devices |

---

## 4. Migration Strategy

### 4.1 Alembic Configuration

```ini
# alembic.ini
[alembic]
script_location = database/migrations
sqlalchemy.url = postgresql+asyncpg://roadguard:roadguard@localhost:5432/roadguard
version_locations = %(script_location)s/versions
file_template = %%(year)d%%(month).2d%%(day).2d_%%(hour).2d%%(minute).2d_%%(rev)s_%%(slug)s
```

### 4.2 Migration Naming Convention

```
YYYYMMDD_HHMMSS_<action>_<entity>.py
```

Examples:
- `20241214_103000_create_users_table.py`
- `20241214_110000_add_vehicle_telemetry_table.py`
- `20241215_090000_add_hazard_spatial_index.py`
- `20241216_140000_add_risk_assessment_table.py`

### 4.3 Migration Rules

1. **One logical change per migration**
2. **Always include downgrade()** (or mark as irreversible with comment)
3. **Test upgrade + downgrade** before committing
4. **No data migrations in schema migrations** - separate data migration scripts
5. **Index migrations separate** from table creation

---

## 5. Seed Data

### 5.1 Default Roles

```sql
-- Users are created via registration, but roles are:
-- driver, authority, admin
```

### 5.2 Sample Road Segments (Build 2)

```json
[
  {
    "name": "Highway 101 - Section A",
    "geometry": {"type": "LineString", "coordinates": [[-74.0, 40.7], [-73.9, 40.7]]},
    "length_meters": 5000,
    "speed_limit_kph": 100,
    "road_class": "highway",
    "lanes": 4,
    "surface_type": "asphalt"
  }
]
```

### 5.3 Simulated Vehicles (Build 1)

```json
[
  {"vehicle_id": "RG-001", "vehicle_type": "car", "capabilities": {"has_v2v": true, "has_gps": true, "has_camera": true}},
  {"vehicle_id": "RG-002", "vehicle_type": "truck", "capabilities": {"has_v2v": true, "has_gps": true, "has_camera": false}},
  {"vehicle_id": "RG-003", "vehicle_type": "motorcycle", "capabilities": {"has_v2v": false, "has_gps": true, "has_camera": false}}
]
```

---

## 6. Data Retention & Archiving

| Table | Retention Policy | Archival Strategy |
|-------|------------------|-------------------|
| vehicle_telemetry | 90 days hot, 2 years cold | Partition by month, move to cold storage |
| hazards | 1 year active, 5 years archive | Soft delete (status=expired), archive after 1yr |
| ai_detections | 30 days | Aggregate to daily stats, purge raw |
| speed_recommendations | 1 year | Aggregate to hourly stats |
| risk_assessments | 1 year | Aggregate to hourly stats |
| v2v_messages | 7 days | High volume, short retention |
| infrastructure_reports | Permanent | Never delete, only status changes |
| authority_actions | Permanent | Audit trail |

---

## 7. PostGIS Integration (Future)

For advanced spatial queries (Build 4+):

```sql
-- Enable PostGIS extension
CREATE EXTENSION IF NOT EXISTS postgis;

-- Add geometry columns
ALTER TABLE hazards ADD COLUMN geom geometry(Point, 4326);
ALTER TABLE road_segments ADD COLUMN geom geometry(LineString, 4326);
ALTER TABLE infrastructure_reports ADD COLUMN geom geometry(Point, 4326);

-- Create spatial indexes
CREATE INDEX idx_hazards_geom ON hazards USING GIST (geom);
CREATE INDEX idx_road_segments_geom ON road_segments USING GIST (geom);
CREATE INDEX idx_infra_reports_geom ON infrastructure_reports USING GIST (geom);

-- Sync triggers
CREATE OR REPLACE FUNCTION update_hazards_geom() RETURNS trigger AS $$
BEGIN
    NEW.geom = ST_SetSRID(ST_MakePoint(
        (NEW.location->>'coordinates'->>0)::double precision,
        (NEW.location->>'coordinates'->>1)::double precision
    ), 4326);
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;
```

---

## 8. Performance Considerations

### 8.1 Connection Pooling

```python
# backend/app/core/database.py
DATABASE_POOL_SIZE = 10
DATABASE_MAX_OVERFLOW = 20
# For production: Use PgBouncer in transaction mode
```

### 8.2 Query Optimization

- Use `selectinload` for relationships (avoid N+1)
- Paginate all list endpoints
- Use `EXPLAIN ANALYZE` for slow queries
- Materialized views for analytics (Build 4)

### 8.3 Partitioning (Future)

```sql
-- Partition vehicle_telemetry by month
CREATE TABLE vehicle_telemetry (
    ...
) PARTITION BY RANGE (timestamp);

CREATE TABLE vehicle_telemetry_2024_12 PARTITION OF vehicle_telemetry
    FOR VALUES FROM ('2024-12-01') TO ('2025-01-01');
```

---

*This database design evolves with each build. All migrations must be reviewed by Master Agent before applying.*