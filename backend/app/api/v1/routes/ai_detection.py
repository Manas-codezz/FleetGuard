"""
ROADGUARD 360 - AI Detection Routes (Build 3)

AI-based road hazard detection endpoints.
Full implementation for Build 3.
"""

import asyncio
import json
from typing import Optional, List
from uuid import UUID
from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException, status, Query, WebSocket, WebSocketDisconnect
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.logging import get_logger
from app.schemas.ai_detection import (
    AIDetection,
    AIDetectionCreate,
    AIDetectionListResponse,
    DetectionResult,
    HazardType,
    HazardSeverity,
)
from app.services.ai_detection_service import AIDetectionService, get_ai_detection_service

logger = get_logger(__name__)

router = APIRouter()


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
):
    """Get AI detection details by UUID."""
    logger.info("detection_requested", detection_id=str(detection_id))

    detection = await service.get_detection(detection_id)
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
):
    """Create a new AI detection record."""
    logger.info("detection_created", vehicle_id=str(detection_data.vehicle_id))

    detection = await service.create_detection(detection_data)

    # Create hazard events for critical detections
    await service.create_hazard_events_from_detection(detection)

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
):
    """Get AI detection pipeline statistics."""
    logger.info("detection_statistics_requested")

    stats = await service.get_detection_statistics(
        start_time=start_time,
        end_time=end_time,
        vehicle_id=vehicle_id,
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