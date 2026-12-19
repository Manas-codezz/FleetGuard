"""Sample an enrolled camera's JPEGs into the existing detection pipeline."""

import asyncio
from datetime import datetime, timedelta, timezone
from functools import lru_cache
from io import BytesIO
from pathlib import Path
from uuid import uuid5

from fastapi import HTTPException
from sqlalchemy import select
from starlette.concurrency import run_in_threadpool

from app.core.config import settings
from app.core.database import get_db_context
from app.core.geo import distance_m
from app.core.logging import get_logger
from app.models.ai_detection import AIDetection
from app.models.hazard import HazardEvent
from app.schemas.ai_detection import AIDetectionCreate, BoundingBox, DataSource, DetectionResult
from app.services.ai_detection_service import AIDetectionService
from app.services.risk_history import record_nearby_hazard_change

MAX_JPEG_BYTES = 512 * 1024
FEED_TIMEOUT = timedelta(seconds=15)
ANALYSIS_INTERVAL = timedelta(seconds=5)
inference_lock = asyncio.Lock()
logger = get_logger(__name__)


def decode_frame(jpeg: bytes):
    from PIL import Image

    try:
        with Image.open(BytesIO(jpeg), formats=["JPEG"]) as image:
            if max(image.size) > 1920:
                raise ValueError("Frame dimensions must be at most 1920 pixels")
            return image.convert("RGB")
    except (OSError, Image.DecompressionBombError) as error:
        raise ValueError("The camera frame must be a valid JPEG") from error


@lru_cache(maxsize=1)
def load_detector(weights: Path, confidence: float, iou: float):
    from ai_engine.detection.hazard_classifier import create_classifier
    from ai_engine.detection.yolo_detector import YOLODetector

    return YOLODetector(
        model_path=str(weights), model_name=weights.stem,
        confidence_threshold=confidence, iou_threshold=iou, max_detections=40,
    ), create_classifier()


def analyze_frame(image, captured_at: datetime, weights: Path):
    import numpy as np
    from ai_engine.detection.video_scan import classify_frame

    detector, classifier = load_detector(weights, settings.YOLO_CONFIDENCE_THRESHOLD, settings.YOLO_IOU_THRESHOLD)
    frame = np.asarray(image)[:, :, ::-1].copy()
    return classify_frame(frame, captured_at.timestamp(), detector, classifier)


def camera_source(camera) -> DataSource:
    return DataSource.SIMULATED if camera.configuration.get("simulated_camera") is True else DataSource.HARDWARE


async def process_frame(db, camera, snapshot, image) -> list[dict]:
    now = datetime.now(timezone.utc)
    if snapshot.last_analysis_at and now - snapshot.last_analysis_at < ANALYSIS_INTERVAL:
        return []
    if inference_lock.locked():
        snapshot.analysis_status = "busy"
        return []
    snapshot.last_analysis_at = now
    weights = Path(settings.YOLO_MODEL_PATH or "yolov8n.pt").resolve()
    if not weights.is_file():
        snapshot.analysis_status = "unavailable"
        return []
    async with inference_lock:
        try:
            sample = await run_in_threadpool(analyze_frame, image, snapshot.captured_at, weights)
        except (ImportError, OSError, RuntimeError, ValueError) as error:
            logger.warning("gateway_camera_inference_failed", error=str(error))
            snapshot.analysis_status = "unavailable"
            return []
    snapshot.analysis_status = "ready"
    if not sample.objects:
        return []

    service = AIDetectionService(db)
    detection_id = f"CAM-{uuid5(camera.id, snapshot.capture_id.hex).hex}"
    if await service.get_detection_by_detection_id(detection_id):
        raise HTTPException(409, "Capture ID was already analyzed")
    objects = []
    for obj in sample.objects:
        x, y, width, height = obj.metadata["bbox_normalized"]
        objects.append(DetectionResult(
            class_id=obj.metadata["class_id"], class_name=obj.metadata["class_name"],
            confidence=obj.confidence, bounding_box=BoundingBox(x=x, y=y, width=width, height=height),
            hazard_type=obj.hazard_type.value, hazard_severity=obj.severity.value,
            estimated_distance_meters=obj.estimated_distance_m,
        ))
    detection = await service.create_detection(AIDetectionCreate(
        detection_id=detection_id, vehicle_id=snapshot.vehicle_id, camera_id=camera.id,
        timestamp=snapshot.captured_at, detections=objects, processing_time_ms=sample.processing_time_ms,
        model_version=weights.stem[:50], source=camera_source(camera),
    ))
    snapshot.last_detection_id = detection.id
    if detection.location is None:
        return []
    # A stationary camera can see the same obstacle in many consecutive frames.
    nearby = await db.execute(
        select(HazardEvent.type, HazardEvent.location)
        .join(AIDetection, AIDetection.id == HazardEvent.ai_detection_id)
        .where(AIDetection.camera_id == camera.id, AIDetection.vehicle_id == snapshot.vehicle_id,
               HazardEvent.status.in_(("active", "acknowledged")), HazardEvent.expires_at > now)
    )
    reported = {kind for kind, location in nearby if location and distance_m(location, detection.location) <= 100}
    hazards = await service.create_hazard_events_from_detection(detection, reported_types=reported)
    return [hazard.location for hazard in hazards]


async def refresh_camera_risk(locations: list[dict]) -> None:
    async with get_db_context() as db:
        await record_nearby_hazard_change(db, locations)
