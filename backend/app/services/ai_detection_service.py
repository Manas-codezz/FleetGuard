"""
ROADGUARD 360 - AI Detection Service

Business logic for AI detection processing, hazard event creation,
and database operations.
"""

import logging
import uuid
from datetime import datetime, timedelta, timezone
from typing import List, Optional, Dict, Any, Tuple
from uuid import UUID

from sqlalchemy import select, func, and_, desc
from sqlalchemy.ext.asyncio import AsyncSession
from pydantic import ValidationError

from app.models.ai_detection import AIDetection
from app.models.hazard import HazardEvent
from app.models.telemetry import VehicleTelemetry
from app.models.vehicle import Vehicle
from app.schemas.hazard import HazardPoint
from app.schemas.ai_detection import (
    AIDetectionCreate,
    AIDetectionRead,
    AIDetectionListResponse,
    DetectionResult,
    HazardType,
    HazardSeverity,
    DataSource,
)
from fastapi import Depends
from app.core.database import get_db
from app.core.logging import get_logger

logger = get_logger(__name__)


class AIDetectionService:
    """
    Service for AI detection operations.

    Handles:
    - Creating detection records
    - Querying detections with filters
    - Converting detections to hazard events
    - Statistics aggregation
    """

    def __init__(self, db: AsyncSession):
        self.db = db

    async def create_detection(
        self,
        detection_data: AIDetectionCreate,
    ) -> AIDetection:
        """
        Create a new AI detection record.

        Args:
            detection_data: Detection data from API

        Returns:
            Created AIDetection record
        """
        # Generate detection_id if not provided
        detection_id = detection_data.detection_id or f"DET-{uuid.uuid4().hex[:12].upper()}"

        # Convert DetectionResult objects to dict for JSONB storage
        detections_json = []
        for det in detection_data.detections:
            detections_json.append({
                "class_id": det.class_id,
                "class_name": det.class_name,
                "confidence": det.confidence,
                "bounding_box": det.bounding_box.model_dump() if det.bounding_box else None,
                "hazard_type": det.hazard_type.value if det.hazard_type else None,
                "hazard_severity": det.hazard_severity.value if det.hazard_severity else None,
                "estimated_distance_meters": det.estimated_distance_meters,
                "relative_velocity": det.relative_velocity.model_dump() if det.relative_velocity else None,
            })

        detection = AIDetection(
            detection_id=detection_id,
            vehicle_id=detection_data.vehicle_id,
            camera_id=detection_data.camera_id,
            timestamp=detection_data.timestamp,
            image_url=detection_data.image_url,
            location=await self.get_detection_location(detection_data),
            detections=detections_json,
            processing_time_ms=detection_data.processing_time_ms,
            model_version=detection_data.model_version,
            source=detection_data.source.value,
        )

        self.db.add(detection)
        await self.db.flush()
        await self.db.refresh(detection)

        logger.info(
            "ai_detection_created",
            detection_id=detection_id,
            vehicle_id=str(detection_data.vehicle_id),
            num_detections=len(detection_data.detections),
        )

        return detection

    async def get_detection_location(self, data: AIDetectionCreate) -> dict | None:
        if data.location is not None:
            return data.location.model_dump(mode="json")
        timestamp = data.timestamp
        if timestamp.tzinfo is None:
            timestamp = timestamp.replace(tzinfo=timezone.utc)
        location = await self.db.scalar(
            select(VehicleTelemetry.location)
            .where(
                VehicleTelemetry.vehicle_id == data.vehicle_id,
                VehicleTelemetry.timestamp <= timestamp,
                VehicleTelemetry.timestamp >= timestamp - timedelta(seconds=30),
            )
            .order_by(VehicleTelemetry.timestamp.desc())
            .limit(1)
        )
        if not location:
            return None
        try:
            if "coordinates" not in location:
                location = {"coordinates": [location.get("longitude"), location.get("latitude")]}
            return HazardPoint.model_validate(location).model_dump(mode="json")
        except ValidationError:
            return None

    async def get_detection(self, detection_id: UUID, owner_id: UUID | None = None) -> Optional[AIDetection]:
        """Get AI detection by UUID."""
        stmt = select(AIDetection).where(AIDetection.id == detection_id)
        if owner_id is not None:
            stmt = stmt.where(AIDetection.vehicle.has(Vehicle.owner_id == owner_id))
        result = await self.db.execute(stmt)
        return result.scalar_one_or_none()

    async def get_detection_by_detection_id(self, detection_id: str) -> Optional[AIDetection]:
        """Get AI detection by human-readable detection_id."""
        stmt = select(AIDetection).where(AIDetection.detection_id == detection_id)
        result = await self.db.execute(stmt)
        return result.scalar_one_or_none()

    async def list_detections(
        self,
        page: int = 1,
        page_size: int = 20,
        vehicle_id: Optional[UUID] = None,
        camera_id: Optional[UUID] = None,
        start_time: Optional[datetime] = None,
        end_time: Optional[datetime] = None,
        owner_id: UUID | None = None,
    ) -> Tuple[List[AIDetection], int]:
        """
        List AI detections with filtering and pagination.

        Returns:
            Tuple of (detections list, total count)
        """
        stmt = select(AIDetection)
        count_stmt = select(func.count(AIDetection.id))

        # Build filters
        filters = []
        if owner_id is not None:
            filters.append(AIDetection.vehicle.has(Vehicle.owner_id == owner_id))
        if vehicle_id:
            filters.append(AIDetection.vehicle_id == vehicle_id)
        if camera_id:
            filters.append(AIDetection.camera_id == camera_id)
        if start_time:
            filters.append(AIDetection.timestamp >= start_time)
        if end_time:
            filters.append(AIDetection.timestamp <= end_time)

        if filters:
            stmt = stmt.where(and_(*filters))
            count_stmt = count_stmt.where(and_(*filters))

        # Get total count
        total_result = await self.db.execute(count_stmt)
        total = total_result.scalar() or 0

        # Apply pagination and ordering
        stmt = stmt.order_by(desc(AIDetection.timestamp))
        stmt = stmt.offset((page - 1) * page_size).limit(page_size)

        result = await self.db.execute(stmt)
        detections = list(result.scalars().all())

        return detections, total

    async def get_detection_statistics(
        self,
        start_time: Optional[datetime] = None,
        end_time: Optional[datetime] = None,
        vehicle_id: Optional[UUID] = None,
        owner_id: UUID | None = None,
    ) -> Dict[str, Any]:
        """
        Get AI detection statistics.

        Returns:
            Dictionary with statistics
        """
        filters = []
        if owner_id is not None:
            filters.append(AIDetection.vehicle.has(Vehicle.owner_id == owner_id))
        if start_time:
            filters.append(AIDetection.timestamp >= start_time)
        if end_time:
            filters.append(AIDetection.timestamp <= end_time)
        if vehicle_id:
            filters.append(AIDetection.vehicle_id == vehicle_id)

        # Base query
        base_stmt = select(AIDetection)
        if filters:
            base_stmt = base_stmt.where(and_(*filters))

        # Total detections
        total_stmt = select(func.count(AIDetection.id))
        if filters:
            total_stmt = total_stmt.where(and_(*filters))
        total_result = await self.db.execute(total_stmt)
        total_detections = total_result.scalar() or 0

        # Detections by class
        class_stmt = select(
            func.jsonb_array_elements(AIDetection.detections).label("det")
        ).select_from(AIDetection)
        if filters:
            class_stmt = class_stmt.where(and_(*filters))

        class_result = await self.db.execute(class_stmt)
        class_rows = class_result.all()

        class_counts = {}
        confidence_sum = 0.0
        confidence_count = 0

        for row in class_rows:
            det = row[0]  # jsonb element
            if isinstance(det, dict):
                class_name = det.get("class_name", "unknown")
                class_counts[class_name] = class_counts.get(class_name, 0) + 1

                conf = det.get("confidence")
                if conf is not None:
                    confidence_sum += float(conf)
                    confidence_count += 1

        # Average processing time
        avg_time_stmt = select(func.avg(AIDetection.processing_time_ms))
        if filters:
            avg_time_stmt = avg_time_stmt.where(and_(*filters))
        avg_time_result = await self.db.execute(avg_time_stmt)
        avg_processing_time = avg_time_result.scalar() or 0.0

        # Model versions used
        model_stmt = select(AIDetection.model_version, func.count(AIDetection.id)).group_by(AIDetection.model_version)
        if filters:
            model_stmt = model_stmt.where(and_(*filters))
        model_result = await self.db.execute(model_stmt)
        model_versions = {row[0]: row[1] for row in model_result.all()}

        # Most recent model version
        latest_model = "yolov8n"
        if model_versions:
            latest_model = max(model_versions, key=model_versions.get)

        return {
            "total_detections": total_detections,
            "detections_by_class": class_counts,
            "avg_confidence": confidence_sum / max(1, confidence_count),
            "avg_processing_time_ms": float(avg_processing_time),
            "model_versions": model_versions,
            "model_version": latest_model,
            "period": {
                "start": start_time.isoformat() if start_time else None,
                "end": end_time.isoformat() if end_time else None,
            },
        }

    async def create_hazard_events_from_detection(
        self,
        detection: AIDetection,
        min_severity: HazardSeverity = HazardSeverity.MEDIUM,
        *,
        reported_types: set[str] | None = None,
    ) -> List[HazardEvent]:
        """
        Create hazard events from AI detection for critical detections.

        Args:
            detection: AI detection record
            min_severity: Minimum severity to create hazard event

        Returns:
            List of created HazardEvent records
        """
        if detection.location is None:
            return []

        severity_order = {
            HazardSeverity.LOW: 0,
            HazardSeverity.MEDIUM: 1,
            HazardSeverity.HIGH: 2,
            HazardSeverity.CRITICAL: 3,
        }
        min_level = severity_order.get(min_severity, 1)

        hazard_events = []

        for det in detection.detections:
            hazard_severity_str = det.get("hazard_severity")
            if not hazard_severity_str:
                continue

            hazard_severity = HazardSeverity(hazard_severity_str)
            if severity_order.get(hazard_severity, 0) < min_level:
                continue

            hazard_type = det.get("hazard_type")
            if not hazard_type or hazard_type == HazardType.OTHER.value:
                continue
            if reported_types is not None and hazard_type in reported_types:
                continue

            # Generate hazard ID
            hazard_id = f"HAZ-{detection.timestamp.strftime('%Y%m%d')}-{uuid.uuid4().hex[:8].upper()}"

            # Build metadata
            metadata = {
                "bounding_box": det.get("bounding_box"),
                "class_id": det.get("class_id"),
                "class_name": det.get("class_name"),
                "detection_confidence": det.get("confidence"),
                "distance_meters": det.get("estimated_distance_meters"),
                "relative_speed_kph": det.get("relative_velocity", {}).get("speed_kph") if det.get("relative_velocity") else None,
                "source": detection.source,
            }

            # Description
            desc_parts = [f"{hazard_type.replace('_', ' ').capitalize()} detected by camera"]
            if metadata.get("distance_meters"):
                desc_parts.append(f"at {metadata['distance_meters']:.1f}m")
            if metadata.get("relative_speed_kph"):
                desc_parts.append(f"closing at {metadata['relative_speed_kph']:.0f} km/h")
            description = " ".join(desc_parts)

            # Confidence for hazard event
            confidence = det.get("confidence", 0.5)

            hazard_event = HazardEvent(
                hazard_id=hazard_id,
                type=hazard_type,
                severity=hazard_severity.value,
                location=detection.location,
                ai_detection_id=detection.id,
                road_segment_id=None,
                detected_by=detection.vehicle_id,
                detection_method="ai_detection",
                description=description,
                confidence=confidence,
                extra_metadata=metadata,
                status="active",
                expires_at=datetime.now(timezone.utc) + timedelta(hours=1),
                related_vehicles=[str(detection.vehicle_id)],
                related_reports=[],
            )

            self.db.add(hazard_event)
            hazard_events.append(hazard_event)
            if reported_types is not None:
                reported_types.add(hazard_type)

        if hazard_events:
            await self.db.flush()
            logger.info(
                "hazard_events_created_from_detection",
                detection_id=str(detection.id),
                hazard_count=len(hazard_events),
            )

        return hazard_events

    async def get_camera_stream_url(self, camera_id: UUID) -> Optional[str]:
        """
        Get camera stream URL for real-time detection.

        In production, this would query a camera/device registry.
        For now, returns a simulated URL.
        """
        # TODO: Query devices table for camera info
        # For now, return a simulated stream URL
        return f"rtsp://camera-stream.local/{camera_id}/stream"

    async def bulk_create_detections(
        self,
        detections_data: List[AIDetectionCreate],
    ) -> List[AIDetection]:
        """Create multiple detection records in bulk."""
        detections = []

        for data in detections_data:
            detection_id = data.detection_id or f"DET-{uuid.uuid4().hex[:12].upper()}"

            detections_json = []
            for det in data.detections:
                detections_json.append({
                    "class_id": det.class_id,
                    "class_name": det.class_name,
                    "confidence": det.confidence,
                    "bounding_box": det.bounding_box.model_dump() if det.bounding_box else None,
                    "hazard_type": det.hazard_type.value if det.hazard_type else None,
                    "hazard_severity": det.hazard_severity.value if det.hazard_severity else None,
                    "estimated_distance_meters": det.estimated_distance_meters,
                    "relative_velocity": det.relative_velocity.model_dump() if det.relative_velocity else None,
                })

            detection = AIDetection(
                detection_id=detection_id,
                vehicle_id=data.vehicle_id,
                camera_id=data.camera_id,
                timestamp=data.timestamp,
                image_url=data.image_url,
                location=await self.get_detection_location(data),
                detections=detections_json,
                processing_time_ms=data.processing_time_ms,
                model_version=data.model_version,
                source=data.source.value,
            )
            detections.append(detection)

        self.db.add_all(detections)
        await self.db.flush()

        for d in detections:
            await self.db.refresh(d)

        logger.info(f"bulk_created_{len(detections)}_detections")
        return detections


async def get_ai_detection_service(db: AsyncSession = Depends(get_db)) -> AIDetectionService:
    """Dependency injection for AI detection service."""
    return AIDetectionService(db)
