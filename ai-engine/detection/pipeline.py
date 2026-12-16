"""
ROADGUARD 360 - Detection Pipeline

Main AI detection pipeline integrating:
- Video source management
- Frame preprocessing
- YOLO inference
- Hazard classification
- Result annotation
- Database storage
- Real-time streaming
"""

import cv2
import time
import logging
import threading
import uuid
import queue
from typing import Optional, Dict, Any, List, Callable, Generator
from dataclasses import dataclass, field
from enum import Enum
from pathlib import Path
import numpy as np
from datetime import datetime, timezone

from .yolo_detector import YOLODetector, Detection, DetectionResult, create_detector
from .hazard_classifier import HazardClassifier, HazardClassification, HazardType, HazardSeverity, create_classifier
from ..preprocessing.video_source import (
    VideoSource, VideoSourceConfig, SourceType, FrameData, create_video_source
)
from ..preprocessing.frame_processor import (
    FrameProcessor, PreprocessingConfig, ResizeMethod, create_processor,
    draw_detections, draw_hazard_overlay, create_mjpeg_frame, mjpeg_generator
)
from ..evaluation.metrics import PerformanceTracker, create_performance_tracker

logger = logging.getLogger(__name__)


class PipelineState(str, Enum):
    """Pipeline state."""
    STOPPED = "stopped"
    STARTING = "starting"
    RUNNING = "running"
    PAUSED = "paused"
    STOPPING = "stopping"
    ERROR = "error"


@dataclass
class PipelineConfig:
    """Configuration for detection pipeline."""
    # Model settings
    model_name: str = "yolov8n"
    confidence_threshold: float = 0.25
    iou_threshold: float = 0.45
    max_detections: int = 300
    device: Optional[str] = None

    # Preprocessing
    input_size: tuple = (640, 640)
    letterbox: bool = True
    normalize: bool = True
    half_precision: bool = False

    # Hazard classification
    focal_length_px: float = 800.0
    vehicle_speed_kph: float = 0.0  # Updated dynamically

    # Video source
    source_type: SourceType = SourceType.SIMULATED
    source_id: Any = "simulated"
    source_width: Optional[int] = None
    source_height: Optional[int] = None
    source_fps: Optional[float] = None

    # Processing
    process_every_n_frames: int = 1  # 1 = every frame
    max_queue_size: int = 10

    # Output
    enable_annotation: bool = True
    enable_mjpeg_stream: bool = True
    mjpeg_quality: int = 85

    # Database
    enable_db_storage: bool = False
    db_batch_size: int = 10

    # Callbacks
    on_detection: Optional[Callable] = None
    on_hazard: Optional[Callable] = None
    on_frame: Optional[Callable] = None
    on_error: Optional[Callable] = None


@dataclass
class PipelineResult:
    """Result of a single pipeline iteration."""
    frame_id: str
    timestamp: float
    frame: np.ndarray  # Original frame
    annotated_frame: Optional[np.ndarray] = None
    detections: List[Detection] = field(default_factory=list)
    hazards: List[HazardClassification] = field(default_factory=list)
    processing_time_ms: float = 0.0
    preprocessing_time_ms: float = 0.0
    inference_time_ms: float = 0.0
    postprocessing_time_ms: float = 0.0
    metadata: Dict[str, Any] = field(default_factory=dict)


class DetectionPipeline:
    """
    Main detection pipeline for ROADGUARD 360.

    Coordinates:
    1. Video source (webcam, file, RTSP, simulated)
    2. Frame preprocessing (resize, normalize, letterbox)
    3. YOLO inference
    4. Hazard classification
    5. Frame annotation
    6. MJPEG streaming
    7. Database storage
    8. Callbacks for integration
    """

    def __init__(self, config: Optional[PipelineConfig] = None):
        self.config = config or PipelineConfig()
        self.state = PipelineState.STOPPED

        # Components
        self._video_source: Optional[VideoSource] = None
        self._detector: Optional[YOLODetector] = None
        self._classifier: Optional[HazardClassifier] = None
        self._processor: Optional[FrameProcessor] = None
        self._tracker: PerformanceTracker = create_performance_tracker()

        # Threading
        self._thread: Optional[threading.Thread] = None
        self._stop_event = threading.Event()
        self._pause_event = threading.Event()
        self._frame_queue: queue.Queue = queue.Queue(maxsize=self.config.max_queue_size)
        self._result_queue: queue.Queue = queue.Queue(maxsize=self.config.max_queue_size)

        # Stats
        self._frame_count = 0
        self._detection_count = 0
        self._hazard_count = 0
        self._start_time: Optional[float] = None
        self._last_error: Optional[str] = None

        # Database (optional)
        self._db_session = None
        self._db_batch: List[Dict] = []

        logger.info("DetectionPipeline initialized")

    def initialize(self) -> bool:
        """Initialize all pipeline components."""
        try:
            logger.info("Initializing detection pipeline...")

            # Create video source
            source_config = VideoSourceConfig(
                source_type=self.config.source_type,
                source_id=self.config.source_id,
                width=self.config.source_width,
                height=self.config.source_height,
                fps=self.config.source_fps,
            )
            self._video_source = create_video_source(source_config)
            if not self._video_source.open():
                raise RuntimeError("Failed to open video source")

            # Create detector
            self._detector = create_detector(
                model_name=self.config.model_name,
                confidence_threshold=self.config.confidence_threshold,
                iou_threshold=self.config.iou_threshold,
                device=self.config.device,
            )

            # Create classifier
            self._classifier = create_classifier(
                focal_length_px=self.config.focal_length_px,
            )

            # Create frame processor
            resize_method = ResizeMethod.LETTERBOX if self.config.letterbox else ResizeMethod.STRETCH
            self._processor = create_processor(
                target_size=self.config.input_size,
                resize_method=resize_method,
                normalize=self.config.normalize,
                half_precision=self.config.half_precision,
            )

            logger.info("Pipeline initialized successfully")
            return True

        except Exception as e:
            logger.error(f"Pipeline initialization failed: {e}")
            self._last_error = str(e)
            self.state = PipelineState.ERROR
            return False

    def start(self) -> bool:
        """Start the detection pipeline."""
        if self.state == PipelineState.RUNNING:
            logger.warning("Pipeline already running")
            return True

        if self.state != PipelineState.STOPPED and self.state != PipelineState.ERROR:
            logger.warning(f"Cannot start pipeline in state: {self.state}")
            return False

        if self._video_source is None:
            if not self.initialize():
                return False

        self.state = PipelineState.STARTING
        self._stop_event.clear()
        self._pause_event.clear()
        self._start_time = time.time()
        self._frame_count = 0
        self._detection_count = 0
        self._hazard_count = 0

        # Start processing thread
        self._thread = threading.Thread(target=self._run_loop, daemon=True)
        self._thread.start()

        # Wait for running state
        timeout = 5.0
        start = time.time()
        while self.state == PipelineState.STARTING and time.time() - start < timeout:
            time.sleep(0.01)

        if self.state == PipelineState.RUNNING:
            logger.info("Pipeline started successfully")
            return True
        else:
            logger.error(f"Pipeline failed to start, state: {self.state}")
            return False

    def stop(self, timeout: float = 5.0) -> None:
        """Stop the detection pipeline."""
        if self.state == PipelineState.STOPPED:
            return

        logger.info("Stopping pipeline...")
        self.state = PipelineState.STOPPING
        self._stop_event.set()
        self._pause_event.set()  # Unblock if paused

        if self._thread is not None:
            self._thread.join(timeout=timeout)
            self._thread = None

        # Close video source
        if self._video_source is not None:
            self._video_source.close()
            self._video_source = None

        # Flush database batch
        self._flush_db_batch()

        self.state = PipelineState.STOPPED
        logger.info("Pipeline stopped")

    def pause(self) -> None:
        """Pause the pipeline."""
        if self.state == PipelineState.RUNNING:
            self.state = PipelineState.PAUSED
            self._pause_event.set()
            logger.info("Pipeline paused")

    def resume(self) -> None:
        """Resume the pipeline."""
        if self.state == PipelineState.PAUSED:
            self.state = PipelineState.RUNNING
            self._pause_event.clear()
            logger.info("Pipeline resumed")

    def _run_loop(self) -> None:
        """Main processing loop."""
        self.state = PipelineState.RUNNING
        frame_skip_counter = 0

        while not self._stop_event.is_set():
            # Handle pause
            if self._pause_event.is_set():
                time.sleep(0.1)
                continue

            try:
                # Read frame
                frame_data = self._video_source.read()
                if frame_data is None:
                    if self.config.source_type == SourceType.VIDEO_FILE:
                        # End of video file
                        logger.info("End of video file reached")
                        break
                    time.sleep(0.01)
                    continue

                # Frame skipping
                frame_skip_counter += 1
                if frame_skip_counter < self.config.process_every_n_frames:
                    continue
                frame_skip_counter = 0

                # Process frame
                result = self._process_frame(frame_data)

                # Put result in queue (non-blocking)
                try:
                    self._result_queue.put_nowait(result)
                except queue.Full:
                    # Drop oldest result
                    try:
                        self._result_queue.get_nowait()
                        self._result_queue.put_nowait(result)
                    except queue.Empty:
                        pass

                # Callbacks
                if self.config.on_detection and result.detections:
                    self.config.on_detection(result)
                if self.config.on_hazard and result.hazards:
                    self.config.on_hazard(result)
                if self.config.on_frame:
                    self.config.on_frame(result)

                # Update stats
                self._frame_count += 1
                self._detection_count += len(result.detections)
                self._hazard_count += len(result.hazards)

                # Track performance
                self._tracker.record_frame(
                    total_time_ms=result.processing_time_ms,
                    preprocessing_ms=result.preprocessing_time_ms,
                    inference_ms=result.inference_time_ms,
                    postprocessing_ms=result.postprocessing_time_ms,
                    num_detections=len(result.detections),
                    hazards=[{
                        'hazard_type': h.hazard_type.value,
                        'severity': h.severity.value,
                        'confidence': h.confidence,
                        'distance_m': h.estimated_distance_m,
                        'relative_speed_kph': h.relative_speed_kph,
                    } for h in result.hazards],
                )

                # Database batching
                if self.config.enable_db_storage:
                    self._add_to_db_batch(result)

            except Exception as e:
                logger.error(f"Pipeline error: {e}")
                self._last_error = str(e)
                if self.config.on_error:
                    self.config.on_error(e)
                time.sleep(0.1)

        self.state = PipelineState.STOPPED

    def _process_frame(self, frame_data: FrameData) -> PipelineResult:
        """Process a single frame through the pipeline."""
        total_start = time.time()
        frame = frame_data.frame

        # Preprocessing
        preprocess_start = time.time()
        processed = self._processor.process(frame)
        preprocessing_time = (time.time() - preprocess_start) * 1000

        # Inference
        inference_start = time.time()
        detection_result = self._detector.detect(
            processed.tensor.transpose(1, 2, 0) if processed.tensor.shape[0] == 3 else processed.tensor,
            confidence_threshold=self.config.confidence_threshold,
            iou_threshold=self.config.iou_threshold,
        )
        inference_time = (time.time() - inference_start) * 1000

        # Post-processing: hazard classification
        postprocess_start = time.time()
        hazards = []
        detections = detection_result.detections

        for det in detections:
            # Scale bbox back to original frame coordinates
            orig_bbox = self._processor.scale_coords(
                det.bbox_xyxy,
                processed.processed_shape,
                processed.original_shape,
                processed.padding,
            )

            # Classify hazard
            hazard = self._classifier.classify(
                class_id=det.class_id,
                class_name=det.class_name,
                confidence=det.confidence,
                bbox_normalized=(
                    orig_bbox[0] / processed.original_shape[1],
                    orig_bbox[1] / processed.original_shape[0],
                    (orig_bbox[2] - orig_bbox[0]) / processed.original_shape[1],
                    (orig_bbox[3] - orig_bbox[1]) / processed.original_shape[0],
                ),
                image_shape=processed.original_shape,
                vehicle_speed_kph=self.config.vehicle_speed_kph,
            )
            hazards.append(hazard)

            # Update detection with original coordinates
            det.bbox_xyxy = orig_bbox

        postprocessing_time = (time.time() - postprocess_start) * 1000

        # Annotation
        annotated_frame = None
        if self.config.enable_annotation:
            annotated_frame = self._annotate_frame(frame, detections, hazards)

        total_time = (time.time() - total_start) * 1000

        return PipelineResult(
            frame_id=str(uuid.uuid4()),
            timestamp=frame_data.timestamp,
            frame=frame,
            annotated_frame=annotated_frame,
            detections=detections,
            hazards=hazards,
            processing_time_ms=total_time,
            preprocessing_time_ms=preprocessing_time,
            inference_time_ms=inference_time,
            postprocessing_time_ms=postprocessing_time,
            metadata={
                'frame_number': frame_data.frame_number,
                'source_id': frame_data.source_id,
                'model_version': self._detector.model_version,
                'input_size': self.config.input_size,
            }
        )

    def _annotate_frame(
        self,
        frame: np.ndarray,
        detections: List[Detection],
        hazards: List[HazardClassification],
    ) -> np.ndarray:
        """Annotate frame with detections and hazards."""
        # Convert detections to dict format for drawing
        det_dicts = []
        for det, hazard in zip(detections, hazards):
            det_dicts.append({
                'bbox': det.bbox_xyxy.tolist(),
                'confidence': det.confidence,
                'class_id': det.class_id,
                'class_name': det.class_name,
            })

        # Draw standard detections
        annotated = draw_detections(frame, det_dicts, {})

        # Draw hazard overlay
        hazard_dicts = []
        for hazard in hazards:
            hazard_dicts.append({
                'bbox': hazard.metadata.get('bbox_normalized', [0, 0, 0, 0]),
                'hazard_type': hazard.hazard_type.value,
                'severity': hazard.severity.value,
                'confidence': hazard.confidence,
                'distance_m': hazard.estimated_distance_m,
                'relative_speed_kph': hazard.relative_speed_kph,
            })

        annotated = draw_hazard_overlay(annotated, hazard_dicts)

        # Add pipeline info
        info_text = f"FPS: {1000/self._tracker.get_stats().get('latency', {}).get('avg_ms', 1):.1f} | Detections: {len(detections)} | Hazards: {len(hazards)}"
        cv2.putText(annotated, info_text, (10, 30),
                   cv2.FONT_HERSHEY_SIMPLEX, 0.7, (255, 255, 255), 2)

        return annotated

    def _add_to_db_batch(self, result: PipelineResult) -> None:
        """Add result to database batch."""
        # Convert to database format
        record = {
            'detection_id': result.frame_id,
            'vehicle_id': None,  # Would be set by caller
            'camera_id': None,
            'timestamp': datetime.fromtimestamp(result.timestamp, tz=timezone.utc),
            'image_url': None,
            'detections': [
                {
                    'class_id': d.class_id,
                    'class_name': d.class_name,
                    'confidence': d.confidence,
                    'bbox': d.bbox_xyxy.tolist(),
                    'hazard_type': h.hazard_type.value if h else None,
                    'hazard_severity': h.severity.value if h else None,
                    'estimated_distance_meters': h.estimated_distance_m if h else None,
                    'relative_speed_kph': h.relative_speed_kph if h else None,
                }
                for d, h in zip(result.detections, result.hazards)
            ],
            'processing_time_ms': result.processing_time_ms,
            'model_version': result.metadata.get('model_version', 'unknown'),
            'source': 'ai_detection',
        }

        self._db_batch.append(record)

        if len(self._db_batch) >= self.config.db_batch_size:
            self._flush_db_batch()

    def _flush_db_batch(self) -> None:
        """Flush database batch (placeholder for actual DB write)."""
        if self._db_batch:
            logger.debug(f"Flushing {len(self._db_batch)} detection records to database")
            # Actual DB write would happen here
            self._db_batch.clear()

    def get_latest_result(self, timeout: float = 0.1) -> Optional[PipelineResult]:
        """Get latest processing result."""
        try:
            return self._result_queue.get(timeout=timeout)
        except queue.Empty:
            return None

    def get_latest_annotated_frame(self) -> Optional[np.ndarray]:
        """Get latest annotated frame for streaming."""
        result = self.get_latest_result(timeout=0.01)
        if result and result.annotated_frame is not None:
            return result.annotated_frame
        return None

    def get_mjpeg_frame(self) -> Optional[bytes]:
        """Get latest frame as MJPEG bytes."""
        frame = self.get_latest_annotated_frame()
        if frame is not None:
            return create_mjpeg_frame(frame, self.config.mjpeg_quality)
        return None

    def mjpeg_stream(self) -> Generator[bytes, None, None]:
        """Generate MJPEG stream."""
        while self.state == PipelineState.RUNNING:
            frame = self.get_latest_annotated_frame()
            if frame is not None:
                yield create_mjpeg_frame(frame, self.config.mjpeg_quality)
            else:
                time.sleep(0.033)  # ~30 FPS

    def update_vehicle_speed(self, speed_kph: float) -> None:
        """Update vehicle speed for hazard classification."""
        self.config.vehicle_speed_kph = speed_kph
        if self._classifier:
            # Classifier uses speed from config at classification time
            pass

    def set_confidence_threshold(self, threshold: float) -> None:
        """Update confidence threshold."""
        self.config.confidence_threshold = threshold
        if self._detector:
            self._detector.update_thresholds(confidence_threshold=threshold)

    def set_iou_threshold(self, threshold: float) -> None:
        """Update IoU threshold."""
        self.config.iou_threshold = threshold
        if self._detector:
            self._detector.update_thresholds(iou_threshold=threshold)

    def get_stats(self) -> Dict[str, Any]:
        """Get pipeline statistics."""
        tracker_stats = self._tracker.get_stats()
        uptime = time.time() - self._start_time if self._start_time else 0

        return {
            'state': self.state.value,
            'uptime_seconds': uptime,
            'frame_count': self._frame_count,
            'detection_count': self._detection_count,
            'hazard_count': self._hazard_count,
            'avg_fps': self._frame_count / max(1, uptime) if uptime > 0 else 0,
            'video_source': self._video_source.get_properties() if self._video_source else None,
            'model_info': self._detector.get_model_info() if self._detector else None,
            'performance': tracker_stats,
            'last_error': self._last_error,
        }

    def get_config(self) -> Dict[str, Any]:
        """Get current configuration."""
        return {
            'model_name': self.config.model_name,
            'confidence_threshold': self.config.confidence_threshold,
            'iou_threshold': self.config.iou_threshold,
            'input_size': self.config.input_size,
            'source_type': self.config.source_type.value,
            'source_id': str(self.config.source_id),
            'vehicle_speed_kph': self.config.vehicle_speed_kph,
        }

    def __enter__(self):
        self.start()
        return self

    def __exit__(self, exc_type, exc_val, exc_tb):
        self.stop()


def create_pipeline(
    model_name: str = "yolov8n",
    source_type: SourceType = SourceType.SIMULATED,
    source_id: Any = "simulated",
    confidence_threshold: float = 0.25,
    device: Optional[str] = None,
) -> DetectionPipeline:
    """Factory function to create detection pipeline."""
    config = PipelineConfig(
        model_name=model_name,
        confidence_threshold=confidence_threshold,
        device=device,
        source_type=source_type,
        source_id=source_id,
    )
    return DetectionPipeline(config)