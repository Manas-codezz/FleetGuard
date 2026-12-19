"""
ROADGUARD 360 - AI Detection Routes (Build 3)

AI-based road hazard detection endpoints.
Full implementation for Build 3.
"""

import asyncio
import json
from pathlib import Path
from tempfile import TemporaryDirectory
from typing import Optional, List
from uuid import UUID, uuid4, uuid5
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status, Query, WebSocket, WebSocketDisconnect
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from starlette.concurrency import run_in_threadpool

from app.api.v1.routes.auth import get_current_active_user
from app.core.config import settings
from app.core.database import get_db
from app.core.logging import get_logger
from app.models.user import User
from app.models.vehicle import Vehicle
from app.schemas.ai_detection import (
    AIDetection,
    AIDetectionCreate,
    AIDetectionListResponse,
    BoundingBox,
    CaptureVehicle,
    DataSource,
    DetectionResult,
    VideoAnalysis,
)
from app.schemas.hazard import HazardEvent, HazardPoint
from app.services.ai_detection_service import AIDetectionService, get_ai_detection_service
from app.services.risk_history import record_nearby_hazard_change

logger = get_logger(__name__)

router = APIRouter()
video_analysis_lock = asyncio.Lock()
MAX_VIDEO_BYTES = 25 * 1024 * 1024


async def verify_capture_vehicle(db: AsyncSession, vehicle_id: UUID, user: User) -> None:
    vehicle = await db.get(Vehicle, vehicle_id)
    if vehicle is None or (vehicle.owner_id != user.id and user.role not in {"admin", "authority"}):
        raise HTTPException(404, "Vehicle not found")


@router.get("/video/vehicles", response_model=list[CaptureVehicle])
async def list_capture_vehicles(
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_active_user),
):
    return list(await db.scalars(select(Vehicle).where(Vehicle.owner_id == user.id).order_by(Vehicle.vehicle_id)))


@router.post("/video", response_model=VideoAnalysis, status_code=201)
async def analyze_video(
    vehicle_id: UUID = Form(...),
    latitude: float = Form(..., ge=-90, le=90),
    longitude: float = Form(..., ge=-180, le=180),
    video: UploadFile = File(...),
    service: AIDetectionService = Depends(get_ai_detection_service),
    user: User = Depends(get_current_active_user),
):
    """Analyze a local sample video at a supplied map location and save its detections."""
    await verify_capture_vehicle(service.db, vehicle_id, user)
    suffix = Path(video.filename or "").suffix.lower()
    header = await video.read(12)
    if not (
        (suffix == ".avi" and header[:4] == b"RIFF" and header[8:12] == b"AVI ")
        or (suffix in {".mp4", ".mov"} and header[4:8] == b"ftyp")
    ):
        raise HTTPException(415, "Upload an MP4, MOV, or AVI video")
    if video.size is not None and video.size > MAX_VIDEO_BYTES:
        raise HTTPException(413, "Video must be at most 25 MiB")
    weights = Path(settings.YOLO_MODEL_PATH or "yolov8n.pt").resolve()
    if not weights.is_file():
        raise HTTPException(503, "Set YOLO_MODEL_PATH to the local model weights before analyzing video")
    if video_analysis_lock.locked():
        raise HTTPException(429, "Another clip is being analyzed. Try again when it finishes.")

    async with video_analysis_lock:
        try:
            from ai_engine.detection.video_scan import scan_video

            with TemporaryDirectory(prefix="fleetguard-video-") as temp:
                path = Path(temp) / f"sample{suffix}"
                bytes_written = len(header)
                with path.open("wb") as output:
                    output.write(header)
                    while chunk := await video.read(1024 * 1024):
                        bytes_written += len(chunk)
                        if bytes_written > MAX_VIDEO_BYTES:
                            raise HTTPException(413, "Video must be at most 25 MiB")
                        output.write(chunk)
                samples = await run_in_threadpool(
                    scan_video, path, weights, settings.YOLO_CONFIDENCE_THRESHOLD, settings.YOLO_IOU_THRESHOLD
                )
        except ValueError as error:
            raise HTTPException(422, str(error)) from error
        except (ImportError, OSError, RuntimeError) as error:
            logger.error("video_analysis_failed", error=str(error))
            raise HTTPException(503, "The video detector could not run. Check the AI dependencies and model weights.") from error

    clip_id = uuid4().hex
    location = HazardPoint(coordinates=(longitude, latitude))
    camera_id = uuid5(vehicle_id, "fleetguard-sample-video")
    detections = []
    hazards = []
    reported_types: set[str] = set()
    for index, sample in enumerate(samples, start=1):
        if not sample.objects:
            continue
        objects = []
        for obj in sample.objects:
            x, y, width, height = obj.metadata["bbox_normalized"]
            objects.append(DetectionResult(
                class_id=obj.metadata["class_id"],
                class_name=obj.metadata["class_name"],
                confidence=obj.confidence,
                bounding_box=BoundingBox(x=x, y=y, width=width, height=height),
                hazard_type=obj.hazard_type.value,
                hazard_severity=obj.severity.value,
                estimated_distance_meters=obj.estimated_distance_m,
            ))
        detection = await service.create_detection(AIDetectionCreate(
            detection_id=f"VID-{clip_id}-{index:03}",
            vehicle_id=vehicle_id,
            camera_id=camera_id,
            timestamp=datetime.fromtimestamp(sample.timestamp, tz=timezone.utc),
            location=location,
            detections=objects,
            processing_time_ms=sample.processing_time_ms,
            model_version=weights.stem[:50],
            source=DataSource.SIMULATED,
        ))
        detections.append(AIDetection.model_validate(detection))
        new_hazards = await service.create_hazard_events_from_detection(detection, reported_types=reported_types)
        hazards.extend(HazardEvent.model_validate(item.to_dict()) for item in new_hazards)
    if hazards:
        await record_nearby_hazard_change(service.db, [location.model_dump()])
    await service.db.commit()
    return VideoAnalysis(frames_analyzed=len(samples), detections=detections, hazards=hazards)


@router.get(
    "/detections",
    response_model=AIDetectionListResponse,
    summary="List AI detections with filtering and pagination",
)
async def list_detections(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    vehicle_id: Optional[UUID] = Query(None),
    camera_id: Optional[UUID] = Query(None),
    start_time: Optional[datetime] = Query(None),
    end_time: Optional[datetime] = Query(None),
    service: AIDetectionService = Depends(get_ai_detection_service),
    user: User = Depends(get_current_active_user),
):
    """Get paginated list of AI detections with optional filters."""
    logger.info("detections_listed", page=page, page_size=page_size)

    detections, total = await service.list_detections(
        page=page,
        page_size=page_size,
        vehicle_id=vehicle_id,
        camera_id=camera_id,
        start_time=start_time,
        end_time=end_time,
        owner_id=None if user.role in {"admin", "authority"} else user.id,
    )

    total_pages = (total + page_size - 1) // page_size

    return AIDetectionListResponse(
        data=[AIDetection.model_validate(d, from_attributes=True) for d in detections],
        total=total,
        page=page,
        page_size=page_size,
        total_pages=total_pages,
    )


@router.get(
    "/detections/{detection_id}",
    response_model=AIDetection,
    summary="Get AI detection by ID",
)
async def get_detection(
    detection_id: UUID,
    service: AIDetectionService = Depends(get_ai_detection_service),
    user: User = Depends(get_current_active_user),
):
    """Get AI detection details by UUID."""
    logger.info("detection_requested", detection_id=str(detection_id))

    detection = await service.get_detection(detection_id, None if user.role in {"admin", "authority"} else user.id)
    if not detection:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Detection {detection_id} not found",
        )

    return AIDetection.model_validate(detection, from_attributes=True)


@router.post(
    "/detections",
    response_model=AIDetection,
    status_code=status.HTTP_201_CREATED,
    summary="Create AI detection record",
)
async def create_detection(
    detection_data: AIDetectionCreate,
    service: AIDetectionService = Depends(get_ai_detection_service),
    user: User = Depends(get_current_active_user),
):
    """Create a new AI detection record."""
    logger.info("detection_created", vehicle_id=str(detection_data.vehicle_id))

    await verify_capture_vehicle(service.db, detection_data.vehicle_id, user)
    if await service.get_detection_by_detection_id(detection_data.detection_id):
        raise HTTPException(409, "Detection ID already exists")
    detection = await service.create_detection(detection_data)

    hazards = await service.create_hazard_events_from_detection(detection)
    await record_nearby_hazard_change(service.db, [hazard.location for hazard in hazards])
    await service.db.commit()

    return AIDetection.model_validate(detection, from_attributes=True)


@router.get(
    "/models",
    response_model=List[str],
    summary="List available AI models",
)
async def list_models():
    """Get list of available AI detection models."""
    return [
        "yolov8n",
        "yolov8s",
        "yolov8m",
        "yolov8l",
        "yolov8x",
    ]


@router.get(
    "/cameras/{camera_id}/stream",
    summary="Get camera stream URL for detection",
)
async def get_camera_stream(
    camera_id: UUID,
    service: AIDetectionService = Depends(get_ai_detection_service),
):
    """Get camera stream URL for real-time detection."""
    logger.info("camera_stream_requested", camera_id=str(camera_id))

    stream_url = await service.get_camera_stream_url(camera_id)
    if not stream_url:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Camera {camera_id} not found or no stream available",
        )

    return {"camera_id": str(camera_id), "stream_url": stream_url, "format": "rtsp"}


@router.get(
    "/statistics",
    summary="Get AI detection statistics",
)
async def get_detection_statistics(
    start_time: Optional[datetime] = Query(None),
    end_time: Optional[datetime] = Query(None),
    vehicle_id: Optional[UUID] = Query(None),
    service: AIDetectionService = Depends(get_ai_detection_service),
    user: User = Depends(get_current_active_user),
):
    """Get AI detection pipeline statistics."""
    logger.info("detection_statistics_requested")

    stats = await service.get_detection_statistics(
        start_time=start_time,
        end_time=end_time,
        vehicle_id=vehicle_id,
        owner_id=None if user.role in {"admin", "authority"} else user.id,
    )

    return stats


# WebSocket endpoint for real-time MJPEG streaming
@router.websocket("/cameras/{camera_id}/stream/ws")
async def camera_stream_websocket(
    websocket: WebSocket,
    camera_id: UUID,
):
    """
    WebSocket endpoint for real-time annotated video stream.

    Sends MJPEG frames as binary WebSocket messages.
    Client can send control messages (JSON) to adjust detection parameters.
    """
    await websocket.accept()
    logger.info("websocket_connected", camera_id=str(camera_id))

    try:
        # Import here to avoid circular imports
        from ai_engine import create_pipeline, SourceType
        from ai_engine.detection.pipeline import PipelineConfig

        # Create pipeline for this camera
        # In production, would get actual camera URL from device registry
        pipeline = create_pipeline(
            model_name="yolov8n",
            source_type=SourceType.SIMULATED,  # Would be RTSP in production
            source_id="simulated",
            confidence_threshold=0.25,
        )

        if not pipeline.start():
            await websocket.send_json({"error": "Failed to start detection pipeline"})
            await websocket.close()
            return

        try:
            while True:
                # Check for client messages (non-blocking)
                try:
                    msg = await websocket.receive_text()
                    # Parse control messages
                    control = json.loads(msg)
                    if control.get("type") == "set_confidence":
                        pipeline.set_confidence_threshold(control.get("value", 0.25))
                    elif control.get("type") == "set_iou":
                        pipeline.set_iou_threshold(control.get("value", 0.45))
                    elif control.get("type") == "set_speed":
                        pipeline.update_vehicle_speed(control.get("value", 0.0))
                except Exception:
                    pass  # No message or parse error

                # Get latest annotated frame
                mjpeg_frame = pipeline.get_mjpeg_frame()
                if mjpeg_frame:
                    await websocket.send_bytes(mjpeg_frame)
                else:
                    # Send blank frame or wait
                    await asyncio.sleep(0.033)  # ~30 FPS

        except WebSocketDisconnect:
            logger.info("websocket_disconnected", camera_id=str(camera_id))
        finally:
            pipeline.stop()

    except Exception as e:
        logger.error(f"WebSocket error: {e}")
        await websocket.close(code=1011)
