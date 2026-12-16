"""
ROADGUARD 360 - AI Engine Package

AI Detection Pipeline for road hazard detection.
"""

__version__ = "3.0.0"
__author__ = "ROADGUARD 360 Team"

# Detection components
from .detection.yolo_detector import (
    YOLODetector,
    Detection,
    DetectionResult,
    create_detector,
)

from .detection.hazard_classifier import (
    HazardClassifier,
    HazardClassification,
    HazardType,
    HazardSeverity,
    SeverityFactors,
    create_classifier,
    COCO_TO_HAZARD_MAP,
)

from .detection.pipeline import (
    DetectionPipeline,
    PipelineConfig,
    PipelineResult,
    PipelineState,
    create_pipeline,
)

# Preprocessing components
from .preprocessing.video_source import (
    VideoSource,
    VideoSourceConfig,
    FrameData,
    SourceType,
    WebcamSource,
    VideoFileSource,
    RTSPSource,
    HTTPSource,
    SimulatedSource,
    ImageSequenceSource,
    create_video_source,
    open_webcam,
    open_video_file,
    open_rtsp,
    open_simulated,
)

from .preprocessing.frame_processor import (
    FrameProcessor,
    PreprocessingConfig,
    ProcessedFrame,
    ResizeMethod,
    ColorSpace,
    AugmentationPipeline,
    create_processor,
    draw_detections,
    draw_hazard_overlay,
    create_mjpeg_frame,
    mjpeg_generator,
)

# Model management
from .models import (
    ModelRegistry,
    ModelInfo,
    ModelStatus,
    ModelFormat,
    get_registry,
    register_model,
    download_model,
    load_model,
    list_models,
    get_model_info,
)

# Evaluation metrics
from .evaluation.metrics import (
    MetricsCalculator,
    PerformanceTracker,
    RunningMetrics,
    DetectionMetrics,
    create_metrics_calculator,
    create_performance_tracker,
    create_running_metrics,
    calculate_fpr,
    calculate_fnr,
)

__all__ = [
    # Detection
    "YOLODetector",
    "Detection",
    "DetectionResult",
    "create_detector",
    "HazardClassifier",
    "HazardClassification",
    "HazardType",
    "HazardSeverity",
    "SeverityFactors",
    "create_classifier",
    "COCO_TO_HAZARD_MAP",
    "DetectionPipeline",
    "PipelineConfig",
    "PipelineResult",
    "PipelineState",
    "create_pipeline",

    # Preprocessing
    "VideoSource",
    "VideoSourceConfig",
    "FrameData",
    "SourceType",
    "WebcamSource",
    "VideoFileSource",
    "RTSPSource",
    "HTTPSource",
    "SimulatedSource",
    "ImageSequenceSource",
    "create_video_source",
    "open_webcam",
    "open_video_file",
    "open_rtsp",
    "open_simulated",

    "FrameProcessor",
    "PreprocessingConfig",
    "ProcessedFrame",
    "ResizeMethod",
    "ColorSpace",
    "AugmentationPipeline",
    "create_processor",
    "draw_detections",
    "draw_hazard_overlay",
    "create_mjpeg_frame",
    "mjpeg_generator",

    # Models
    "ModelRegistry",
    "ModelInfo",
    "ModelStatus",
    "ModelFormat",
    "get_registry",
    "register_model",
    "download_model",
    "load_model",
    "list_models",
    "get_model_info",

    # Metrics
    "MetricsCalculator",
    "PerformanceTracker",
    "RunningMetrics",
    "DetectionMetrics",
    "create_metrics_calculator",
    "create_performance_tracker",
    "create_running_metrics",
    "calculate_fpr",
    "calculate_fnr",
]