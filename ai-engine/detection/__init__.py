"""
ROADGUARD 360 - Detection Package

YOLO detection, hazard classification, and main pipeline.
"""

from .yolo_detector import (
    YOLODetector,
    Detection,
    DetectionResult,
    create_detector,
)

from .hazard_classifier import (
    HazardClassifier,
    HazardClassification,
    HazardType,
    HazardSeverity,
    SeverityFactors,
    create_classifier,
    COCO_TO_HAZARD_MAP,
)

from .pipeline import (
    DetectionPipeline,
    PipelineConfig,
    PipelineResult,
    PipelineState,
    create_pipeline,
)

__all__ = [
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
]