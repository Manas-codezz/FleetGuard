"""
ROADGUARD 360 - YOLOv8 Detector Wrapper

Ultralytics YOLOv8 wrapper for road hazard detection.
Supports configurable confidence thresholds, NMS, and model versioning.
"""

import time
import logging
from pathlib import Path
from typing import List, Dict, Any, Optional, Tuple
from dataclasses import dataclass
import numpy as np

try:
    from ultralytics import YOLO
    ULTRALYTICS_AVAILABLE = True
except ImportError:
    ULTRALYTICS_AVAILABLE = False
    YOLO = None

logger = logging.getLogger(__name__)


@dataclass
class Detection:
    """Single detection result from YOLO model."""
    class_id: int
    class_name: str
    confidence: float
    bbox_xyxy: np.ndarray  # [x1, y1, x2, y2] in pixel coordinates
    bbox_xywh: np.ndarray  # [x, y, w, h] in pixel coordinates
    bbox_normalized: np.ndarray  # [x, y, w, h] normalized 0-1


@dataclass
class DetectionResult:
    """Complete detection result with metadata."""
    detections: List[Detection]
    processing_time_ms: float
    model_version: str
    image_shape: Tuple[int, int]  # (height, width)
    timestamp: float


class YOLODetector:
    """
    YOLOv8 detector wrapper for road hazard detection.

    Features:
    - Configurable confidence threshold and NMS
    - Multiple model size support (n, s, m, l, x)
    - GPU/CPU auto-detection
    - Model version tracking
    - Batch and single image inference
    """

    # COCO class names (YOLOv8 default)
    COCO_CLASSES = {
        0: 'person', 1: 'bicycle', 2: 'car', 3: 'motorcycle', 4: 'airplane',
        5: 'bus', 6: 'train', 7: 'truck', 8: 'boat', 9: 'traffic light',
        10: 'fire hydrant', 11: 'stop sign', 12: 'parking meter', 13: 'bench',
        14: 'bird', 15: 'cat', 16: 'dog', 17: 'horse', 18: 'sheep', 19: 'cow',
        20: 'elephant', 21: 'bear', 22: 'zebra', 23: 'giraffe', 24: 'backpack',
        25: 'umbrella', 26: 'handbag', 27: 'tie', 28: 'suitcase', 29: 'frisbee',
        30: 'skis', 31: 'snowboard', 32: 'sports ball', 33: 'kite',
        34: 'baseball bat', 35: 'baseball glove', 36: 'skateboard',
        37: 'surfboard', 38: 'tennis racket', 39: 'bottle', 40: 'wine glass',
        41: 'cup', 42: 'fork', 43: 'knife', 44: 'spoon', 45: 'bowl',
        46: 'banana', 47: 'apple', 48: 'sandwich', 49: 'orange', 50: 'broccoli',
        51: 'carrot', 52: 'hot dog', 53: 'pizza', 54: 'donut', 55: 'cake',
        56: 'chair', 57: 'couch', 58: 'potted plant', 59: 'bed', 60: 'dining table',
        61: 'toilet', 62: 'tv', 63: 'laptop', 64: 'mouse', 65: 'remote',
        66: 'keyboard', 67: 'cell phone', 68: 'microwave', 69: 'oven',
        70: 'toaster', 71: 'sink', 72: 'refrigerator', 73: 'book', 74: 'clock',
        75: 'vase', 76: 'scissors', 77: 'teddy bear', 78: 'hair drier',
        79: 'toothbrush'
    }

    # Available model variants
    MODEL_VARIANTS = {
        'yolov8n': 'YOLOv8 Nano (fastest, least accurate)',
        'yolov8s': 'YOLOv8 Small',
        'yolov8m': 'YOLOv8 Medium',
        'yolov8l': 'YOLOv8 Large',
        'yolov8x': 'YOLOv8 Extra Large (slowest, most accurate)',
    }

    def __init__(
        self,
        model_name: str = 'yolov8n',
        confidence_threshold: float = 0.25,
        iou_threshold: float = 0.45,
        max_detections: int = 300,
        device: Optional[str] = None,
        model_path: Optional[str] = None,
    ):
        """
        Initialize YOLO detector.

        Args:
            model_name: Model variant (yolov8n, yolov8s, yolov8m, yolov8l, yolov8x)
            confidence_threshold: Minimum confidence for detections
            iou_threshold: IoU threshold for NMS
            max_detections: Maximum detections per image
            device: Device to run on ('cuda', 'cpu', 'mps', or None for auto)
            model_path: Custom path to model weights (optional)
        """
        if not ULTRALYTICS_AVAILABLE:
            raise RuntimeError(
                "Ultralytics not installed. Install with: pip install ultralytics"
            )

        self.model_name = model_name
        self.confidence_threshold = confidence_threshold
        self.iou_threshold = iou_threshold
        self.max_detections = max_detections
        self.device = device or self._get_default_device()

        # Load model
        model_file = model_path or f"{model_name}.pt"
        logger.info(f"Loading YOLO model: {model_file} on device: {self.device}")

        start_time = time.time()
        self.model = YOLO(model_file)
        self.model.to(self.device)
        load_time = time.time() - start_time

        logger.info(f"Model loaded in {load_time:.2f}s")

        # Model metadata
        self.model_version = model_name
        self.model_info = {
            'name': model_name,
            'load_time_seconds': load_time,
            'device': self.device,
            'num_classes': len(self.model.names),
            'class_names': self.model.names,
        }

        # Warmup
        self._warmup()

    def _get_default_device(self) -> str:
        """Auto-detect best available device."""
        try:
            import torch
            if torch.cuda.is_available():
                return 'cuda'
            elif hasattr(torch.backends, 'mps') and torch.backends.mps.is_available():
                return 'mps'
        except ImportError:
            pass
        return 'cpu'

    def _warmup(self) -> None:
        """Warm up model with dummy inference."""
        try:
            dummy = np.zeros((640, 640, 3), dtype=np.uint8)
            _ = self.model(dummy, verbose=False)
            logger.debug("Model warmup complete")
        except Exception as e:
            logger.warning(f"Model warmup failed: {e}")

    def detect(
        self,
        image: np.ndarray,
        confidence_threshold: Optional[float] = None,
        iou_threshold: Optional[float] = None,
        classes: Optional[List[int]] = None,
    ) -> DetectionResult:
        """
        Run detection on a single image.

        Args:
            image: Input image as numpy array (H, W, C) BGR or RGB
            confidence_threshold: Override default confidence threshold
            iou_threshold: Override default IoU threshold
            classes: Filter by specific class IDs (optional)

        Returns:
            DetectionResult with detections and metadata
        """
        start_time = time.time()

        conf_thresh = confidence_threshold or self.confidence_threshold
        iou_thresh = iou_threshold or self.iou_threshold

        # Run inference
        results = self.model(
            image,
            conf=conf_thresh,
            iou=iou_thresh,
            max_det=self.max_detections,
            classes=classes,
            verbose=False,
        )

        processing_time = (time.time() - start_time) * 1000  # ms

        # Parse results
        detections = self._parse_results(results[0], image.shape[:2])

        return DetectionResult(
            detections=detections,
            processing_time_ms=processing_time,
            model_version=self.model_version,
            image_shape=image.shape[:2],
            timestamp=time.time(),
        )

    def detect_batch(
        self,
        images: List[np.ndarray],
        confidence_threshold: Optional[float] = None,
        iou_threshold: Optional[float] = None,
        classes: Optional[List[int]] = None,
    ) -> List[DetectionResult]:
        """
        Run detection on a batch of images.

        Args:
            images: List of input images as numpy arrays
            confidence_threshold: Override default confidence threshold
            iou_threshold: Override default IoU threshold
            classes: Filter by specific class IDs (optional)

        Returns:
            List of DetectionResult objects
        """
        start_time = time.time()

        conf_thresh = confidence_threshold or self.confidence_threshold
        iou_thresh = iou_threshold or self.iou_threshold

        # Run batch inference
        results = self.model(
            images,
            conf=conf_thresh,
            iou=iou_thresh,
            max_det=self.max_detections,
            classes=classes,
            verbose=False,
        )

        total_time = (time.time() - start_time) * 1000  # ms
        per_image_time = total_time / len(images) if images else 0

        # Parse results for each image
        detection_results = []
        for i, result in enumerate(results):
            detections = self._parse_results(result, images[i].shape[:2])
            detection_results.append(DetectionResult(
                detections=detections,
                processing_time_ms=per_image_time,
                model_version=self.model_version,
                image_shape=images[i].shape[:2],
                timestamp=time.time(),
            ))

        return detection_results

    def _parse_results(
        self,
        result: Any,
        image_shape: Tuple[int, int]
    ) -> List[Detection]:
        """Parse Ultralytics results into Detection objects."""
        detections = []
        height, width = image_shape

        if result.boxes is None or len(result.boxes) == 0:
            return detections

        boxes = result.boxes.xyxy.cpu().numpy()  # [x1, y1, x2, y2]
        confidences = result.boxes.conf.cpu().numpy()
        class_ids = result.boxes.cls.cpu().numpy().astype(int)

        for box, conf, cls_id in zip(boxes, confidences, class_ids):
            x1, y1, x2, y2 = box
            w = x2 - x1
            h = y2 - y1

            # Normalized coordinates
            bbox_norm = np.array([
                x1 / width, y1 / height, w / width, h / height
            ], dtype=np.float32)

            # Pixel coordinates (xywh)
            bbox_xywh = np.array([x1, y1, w, h], dtype=np.float32)

            class_name = self.COCO_CLASSES.get(cls_id, f'class_{cls_id}')

            detections.append(Detection(
                class_id=cls_id,
                class_name=class_name,
                confidence=float(conf),
                bbox_xyxy=box.astype(np.float32),
                bbox_xywh=bbox_xywh,
                bbox_normalized=bbox_norm,
            ))

        return detections

    def get_model_info(self) -> Dict[str, Any]:
        """Get model metadata."""
        return self.model_info.copy()

    def update_thresholds(
        self,
        confidence_threshold: Optional[float] = None,
        iou_threshold: Optional[float] = None,
        max_detections: Optional[int] = None,
    ) -> None:
        """Update detection thresholds."""
        if confidence_threshold is not None:
            self.confidence_threshold = confidence_threshold
        if iou_threshold is not None:
            self.iou_threshold = iou_threshold
        if max_detections is not None:
            self.max_detections = max_detections
        logger.info(
            f"Updated thresholds: conf={self.confidence_threshold}, "
            f"iou={self.iou_threshold}, max_det={self.max_detections}"
        )


def create_detector(
    model_name: str = 'yolov8n',
    confidence_threshold: float = 0.25,
    iou_threshold: float = 0.45,
    device: Optional[str] = None,
) -> YOLODetector:
    """Factory function to create YOLO detector."""
    return YOLODetector(
        model_name=model_name,
        confidence_threshold=confidence_threshold,
        iou_threshold=iou_threshold,
        device=device,
    )