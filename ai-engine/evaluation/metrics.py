"""
ROADGUARD 360 - Detection Metrics

Evaluation metrics for AI detection pipeline:
- mAP (mean Average Precision)
- Latency measurements
- FPR (False Positive Rate)
- F1 Score, Precision, Recall
- Per-class metrics
- Real-time performance tracking
"""

import time
import logging
import threading
from typing import List, Dict, Any, Optional, Tuple, Union
from dataclasses import dataclass, field
from collections import defaultdict, deque
from enum import Enum
import numpy as np

logger = logging.getLogger(__name__)


class MetricType(str, Enum):
    """Types of metrics."""
    MAP = "map"
    MAP50 = "map50"
    MAP75 = "map75"
    PRECISION = "precision"
    RECALL = "recall"
    F1 = "f1"
    LATENCY = "latency"
    FPS = "fps"
    FPR = "fpr"
    FN_RATE = "fn_rate"


@dataclass
class DetectionMetrics:
    """Metrics for a single detection evaluation."""
    # Per-image metrics
    num_gt: int = 0
    num_pred: int = 0
    num_tp: int = 0
    num_fp: int = 0
    num_fn: int = 0

    # Aggregated metrics
    precision: float = 0.0
    recall: float = 0.0
    f1: float = 0.0
    map50: float = 0.0
    map75: float = 0.0
    map: float = 0.0

    # Per-class metrics
    per_class: Dict[str, Dict[str, float]] = field(default_factory=dict)

    # Timing
    inference_time_ms: float = 0.0
    preprocessing_time_ms: float = 0.0
    postprocessing_time_ms: float = 0.0
    total_time_ms: float = 0.0

    def to_dict(self) -> Dict[str, Any]:
        return {
            'num_gt': self.num_gt,
            'num_pred': self.num_pred,
            'num_tp': self.num_tp,
            'num_fp': self.num_fp,
            'num_fn': self.num_fn,
            'precision': self.precision,
            'recall': self.recall,
            'f1': self.f1,
            'map50': self.map50,
            'map75': self.map75,
            'map': self.map,
            'per_class': self.per_class,
            'inference_time_ms': self.inference_time_ms,
            'preprocessing_time_ms': self.preprocessing_time_ms,
            'postprocessing_time_ms': self.postprocessing_time_ms,
            'total_time_ms': self.total_time_ms,
        }


@dataclass
class RunningMetrics:
    """Running metrics for real-time monitoring."""
    # Counters
    total_frames: int = 0
    total_detections: int = 0
    total_gt: int = 0

    # Latency tracking (sliding window)
    latency_window: deque = field(default_factory=lambda: deque(maxlen=100))
    fps_window: deque = field(default_factory=lambda: deque(maxlen=100))

    # Aggregated
    avg_latency_ms: float = 0.0
    avg_fps: float = 0.0
    min_latency_ms: float = float('inf')
    max_latency_ms: float = 0.0

    # Detection quality
    total_tp: int = 0
    total_fp: int = 0
    total_fn: int = 0

    # Per-class running counts
    class_tp: Dict[str, int] = field(default_factory=lambda: defaultdict(int))
    class_fp: Dict[str, int] = field(default_factory=lambda: defaultdict(int))
    class_fn: Dict[str, int] = field(default_factory=lambda: defaultdict(int))
    class_gt: Dict[str, int] = field(default_factory=lambda: defaultdict(int))

    # Lock for thread safety
    _lock: threading.Lock = field(default_factory=threading.Lock)

    def update_latency(self, latency_ms: float) -> None:
        """Update latency metrics."""
        with self._lock:
            self.latency_window.append(latency_ms)
            self.avg_latency_ms = sum(self.latency_window) / len(self.latency_window)
            self.min_latency_ms = min(self.min_latency_ms, latency_ms)
            self.max_latency_ms = max(self.max_latency_ms, latency_ms)

    def update_fps(self, fps: float) -> None:
        """Update FPS metrics."""
        with self._lock:
            self.fps_window.append(fps)
            self.avg_fps = sum(self.fps_window) / len(self.fps_window)

    def update_detection(
        self,
        num_gt: int,
        num_pred: int,
        num_tp: int,
        num_fp: int,
        num_fn: int,
        class_details: Optional[Dict[str, Dict[str, int]]] = None,
    ) -> None:
        """Update detection counts."""
        with self._lock:
            self.total_frames += 1
            self.total_gt += num_gt
            self.total_detections += num_pred
            self.total_tp += num_tp
            self.total_fp += num_fp
            self.total_fn += num_fn

            if class_details:
                for cls_name, counts in class_details.items():
                    self.class_tp[cls_name] += counts.get('tp', 0)
                    self.class_fp[cls_name] += counts.get('fp', 0)
                    self.class_fn[cls_name] += counts.get('fn', 0)
                    self.class_gt[cls_name] += counts.get('gt', 0)

    def get_summary(self) -> Dict[str, Any]:
        """Get current metrics summary."""
        with self._lock:
            precision = self.total_tp / max(1, self.total_tp + self.total_fp)
            recall = self.total_tp / max(1, self.total_tp + self.total_fn)
            f1 = 2 * precision * recall / max(1e-6, precision + recall)
            fpr = self.total_fp / max(1, self.total_fp + self.total_tp)

            per_class = {}
            for cls in set(list(self.class_tp.keys()) + list(self.class_fp.keys()) + list(self.class_fn.keys())):
                tp = self.class_tp.get(cls, 0)
                fp = self.class_fp.get(cls, 0)
                fn = self.class_fn.get(cls, 0)
                gt = self.class_gt.get(cls, 0)

                p = tp / max(1, tp + fp)
                r = tp / max(1, tp + fn)
                f = 2 * p * r / max(1e-6, p + r)

                per_class[cls] = {
                    'precision': p,
                    'recall': r,
                    'f1': f,
                    'tp': tp,
                    'fp': fp,
                    'fn': fn,
                    'gt': gt,
                }

            return {
                'total_frames': self.total_frames,
                'total_detections': self.total_detections,
                'total_gt': self.total_gt,
                'precision': precision,
                'recall': recall,
                'f1': f1,
                'fpr': fpr,
                'avg_latency_ms': self.avg_latency_ms,
                'min_latency_ms': self.min_latency_ms if self.min_latency_ms != float('inf') else 0,
                'max_latency_ms': self.max_latency_ms,
                'avg_fps': self.avg_fps,
                'per_class': per_class,
            }

    def reset(self) -> None:
        """Reset all metrics."""
        with self._lock:
            self.__init__()


class MetricsCalculator:
    """
    Calculate detection metrics (mAP, precision, recall, F1).

    Implements COCO-style evaluation with IoU thresholds.
    """

    def __init__(self, iou_thresholds: Optional[List[float]] = None):
        """
        Initialize metrics calculator.

        Args:
            iou_thresholds: IoU thresholds for mAP calculation
                           Default: [0.5, 0.55, ..., 0.95] (COCO standard)
        """
        self.iou_thresholds = iou_thresholds or [0.5 + 0.05 * i for i in range(10)]
        self.iou_threshold_50 = 0.5
        self.iou_threshold_75 = 0.75

        logger.info(f"MetricsCalculator initialized with IoU thresholds: {self.iou_thresholds}")

    def calculate_iou(
        self,
        box1: np.ndarray,
        box2: np.ndarray,
        format: str = 'xyxy'
    ) -> float:
        """
        Calculate IoU between two boxes.

        Args:
            box1, box2: Boxes as [x1, y1, x2, y2] or [x, y, w, h]
            format: 'xyxy' or 'xywh'

        Returns:
            IoU value (0-1)
        """
        if format == 'xywh':
            # Convert to xyxy
            box1 = np.array([box1[0], box1[1], box1[0] + box1[2], box1[1] + box1[3]])
            box2 = np.array([box2[0], box2[1], box2[0] + box2[2], box2[1] + box2[3]])

        # Intersection
        x1 = max(box1[0], box2[0])
        y1 = max(box1[1], box2[1])
        x2 = min(box1[2], box2[2])
        y2 = min(box1[3], box2[3])

        if x2 <= x1 or y2 <= y1:
            return 0.0

        intersection = (x2 - x1) * (y2 - y1)

        # Union
        area1 = (box1[2] - box1[0]) * (box1[3] - box1[1])
        area2 = (box2[2] - box2[0]) * (box2[3] - box2[1])
        union = area1 + area2 - intersection

        return intersection / union if union > 0 else 0.0

    def calculate_iou_matrix(
        self,
        boxes1: np.ndarray,
        boxes2: np.ndarray,
        format: str = 'xyxy'
    ) -> np.ndarray:
        """
        Calculate IoU matrix between two sets of boxes.

        Args:
            boxes1: (N, 4) array
            boxes2: (M, 4) array
            format: 'xyxy' or 'xywh'

        Returns:
            (N, M) IoU matrix
        """
        if len(boxes1) == 0 or len(boxes2) == 0:
            return np.zeros((len(boxes1), len(boxes2)))

        if format == 'xywh':
            boxes1 = self._xywh_to_xyxy(boxes1)
            boxes2 = self._xywh_to_xyxy(boxes2)

        # Vectorized IoU calculation
        # boxes1: (N, 4), boxes2: (M, 4)
        # Expand dims for broadcasting
        b1 = boxes1[:, np.newaxis, :]  # (N, 1, 4)
        b2 = boxes2[np.newaxis, :, :]  # (1, M, 4)

        # Intersection
        x1 = np.maximum(b1[..., 0], b2[..., 0])
        y1 = np.maximum(b1[..., 1], b2[..., 1])
        x2 = np.minimum(b1[..., 2], b2[..., 2])
        y2 = np.minimum(b1[..., 3], b2[..., 3])

        intersection_w = np.maximum(0, x2 - x1)
        intersection_h = np.maximum(0, y2 - y1)
        intersection = intersection_w * intersection_h

        # Areas
        area1 = (b1[..., 2] - b1[..., 0]) * (b1[..., 3] - b1[..., 1])
        area2 = (b2[..., 2] - b2[..., 0]) * (b2[..., 3] - b2[..., 1])

        union = area1 + area2 - intersection

        iou = intersection / np.maximum(union, 1e-6)
        return iou

    def _xywh_to_xyxy(self, boxes: np.ndarray) -> np.ndarray:
        """Convert xywh to xyxy format."""
        result = boxes.copy()
        result[:, 2] = boxes[:, 0] + boxes[:, 2]
        result[:, 3] = boxes[:, 1] + boxes[:, 3]
        return result

    def match_predictions(
        self,
        pred_boxes: np.ndarray,
        pred_scores: np.ndarray,
        pred_classes: np.ndarray,
        gt_boxes: np.ndarray,
        gt_classes: np.ndarray,
        iou_threshold: float = 0.5,
    ) -> Tuple[np.ndarray, np.ndarray, np.ndarray]:
        """
        Match predictions to ground truth using IoU.

        Returns:
            (tp_mask, fp_mask, fn_mask) boolean arrays
        """
        num_pred = len(pred_boxes)
        num_gt = len(gt_boxes)

        if num_pred == 0:
            return (
                np.zeros(0, dtype=bool),
                np.zeros(0, dtype=bool),
                np.ones(num_gt, dtype=bool)
            )

        if num_gt == 0:
            return (
                np.zeros(num_pred, dtype=bool),
                np.ones(num_pred, dtype=bool),
                np.zeros(0, dtype=bool)
            )

        # Calculate IoU matrix
        iou_matrix = self.calculate_iou_matrix(pred_boxes, gt_boxes)

        # Sort predictions by confidence (descending)
        sorted_indices = np.argsort(pred_scores)[::-1]

        # Track matched GT
        gt_matched = np.zeros(num_gt, dtype=bool)
        pred_tp = np.zeros(num_pred, dtype=bool)
        pred_fp = np.zeros(num_pred, dtype=bool)

        for pred_idx in sorted_indices:
            # Find best matching GT
            best_iou = 0.0
            best_gt_idx = -1

            for gt_idx in range(num_gt):
                if gt_matched[gt_idx]:
                    continue
                if pred_classes[pred_idx] != gt_classes[gt_idx]:
                    continue

                iou = iou_matrix[pred_idx, gt_idx]
                if iou > best_iou and iou >= iou_threshold:
                    best_iou = iou
                    best_gt_idx = gt_idx

            if best_gt_idx >= 0:
                pred_tp[pred_idx] = True
                gt_matched[best_gt_idx] = True
            else:
                pred_fp[pred_idx] = True

        # Unmatched GT are false negatives
        gt_fn = ~gt_matched

        return pred_tp, pred_fp, gt_fn

    def calculate_ap(
        self,
        tp: np.ndarray,
        fp: np.ndarray,
        num_gt: int,
    ) -> float:
        """
        Calculate Average Precision (AP) from TP/FP arrays.

        Uses 11-point interpolation (VOC) or all-point (COCO).
        """
        if num_gt == 0:
            return 0.0

        if len(tp) == 0:
            return 0.0

        # Sort by confidence (assumed already sorted)
        # tp and fp are already aligned with sorted predictions

        # Cumulative sums
        tp_cumsum = np.cumsum(tp)
        fp_cumsum = np.cumsum(fp)

        # Precision and recall
        recalls = tp_cumsum / num_gt
        precisions = tp_cumsum / (tp_cumsum + fp_cumsum)

        # COCO-style: 101-point interpolation
        ap = 0.0
        for t in np.linspace(0, 1, 101):
            # Find precision at recall >= t
            mask = recalls >= t
            if np.any(mask):
                p = np.max(precisions[mask])
                ap += p / 101

        return ap

    def evaluate(
        self,
        predictions: List[Dict[str, Any]],
        ground_truth: List[Dict[str, Any]],
        class_names: Optional[Dict[int, str]] = None,
    ) -> DetectionMetrics:
        """
        Evaluate predictions against ground truth.

        Args:
            predictions: List of dicts with keys:
                - boxes: (N, 4) array in xyxy format
                - scores: (N,) confidence scores
                - classes: (N,) class IDs
            ground_truth: List of dicts with keys:
                - boxes: (M, 4) array in xyxy format
                - classes: (M,) class IDs
            class_names: Optional mapping from class_id to name

        Returns:
            DetectionMetrics object
        """
        all_tp = {t: [] for t in self.iou_thresholds}
        all_fp = {t: [] for t in self.iou_thresholds}
        all_gt_counts = defaultdict(int)
        all_pred_counts = defaultdict(int)

        total_gt = 0
        total_pred = 0
        total_tp_50 = 0
        total_fp_50 = 0
        total_fn_50 = 0

        per_class_results = {}

        for pred, gt in zip(predictions, ground_truth):
            pred_boxes = pred.get('boxes', np.zeros((0, 4)))
            pred_scores = pred.get('scores', np.zeros(0))
            pred_classes = pred.get('classes', np.zeros(0, dtype=int))

            gt_boxes = gt.get('boxes', np.zeros((0, 4)))
            gt_classes = gt.get('classes', np.zeros(0, dtype=int))

            total_gt += len(gt_boxes)
            total_pred += len(pred_boxes)

            # Get all unique classes in this pair
            all_classes = set(pred_classes) | set(gt_classes)

            for cls in all_classes:
                cls_name = class_names.get(cls, str(cls)) if class_names else str(cls)
                all_gt_counts[cls_name] += np.sum(gt_classes == cls)
                all_pred_counts[cls_name] += np.sum(pred_classes == cls)

                # Filter by class
                pred_mask = pred_classes == cls
                gt_mask = gt_classes == cls

                cls_pred_boxes = pred_boxes[pred_mask]
                cls_pred_scores = pred_scores[pred_mask]
                cls_gt_boxes = gt_boxes[gt_mask]

                if len(cls_pred_boxes) == 0 and len(cls_gt_boxes) == 0:
                    continue

                # Match at IoU=0.5
                tp_50, fp_50, fn_50 = self.match_predictions(
                    cls_pred_boxes, cls_pred_scores,
                    pred_classes[pred_mask],
                    cls_gt_boxes, gt_classes[gt_mask],
                    iou_threshold=0.5
                )

                total_tp_50 += np.sum(tp_50)
                total_fp_50 += np.sum(fp_50)
                total_fn_50 += np.sum(fn_50)

                # Calculate AP at multiple IoU thresholds
                aps = []
                for iou_thresh in self.iou_thresholds:
                    tp, fp, fn = self.match_predictions(
                        cls_pred_boxes, cls_pred_scores,
                        pred_classes[pred_mask],
                        cls_gt_boxes, gt_classes[gt_mask],
                        iou_threshold=iou_thresh
                    )

                    ap = self.calculate_ap(tp, fp, len(cls_gt_boxes))
                    aps.append(ap)

                    all_tp[iou_thresh].extend(tp.tolist())
                    all_fp[iou_thresh].extend(fp.tolist())

                # Store per-class results
                per_class_results[cls_name] = {
                    'ap': np.mean(aps),
                    'ap50': aps[0],  # IoU=0.5
                    'ap75': aps[5] if len(aps) > 5 else aps[-1],  # IoU=0.75
                    'precision': np.sum(tp_50) / max(1, np.sum(tp_50) + np.sum(fp_50)),
                    'recall': np.sum(tp_50) / max(1, np.sum(tp_50) + np.sum(fn_50)),
                    'gt_count': len(cls_gt_boxes),
                    'pred_count': len(cls_pred_boxes),
                }

        # Overall metrics at IoU=0.5
        precision_50 = total_tp_50 / max(1, total_tp_50 + total_fp_50)
        recall_50 = total_tp_50 / max(1, total_tp_50 + total_fn_50)
        f1_50 = 2 * precision_50 * recall_50 / max(1e-6, precision_50 + recall_50)

        # mAP across all IoU thresholds
        map_scores = []
        for iou_thresh in self.iou_thresholds:
            tp_all = np.array(all_tp[iou_thresh])
            fp_all = np.array(all_fp[iou_thresh])
            # Need total GT for this threshold - approximate
            map_scores.append(self.calculate_ap(tp_all, fp_all, total_gt))

        map_score = np.mean(map_scores)
        map50 = map_scores[0] if map_scores else 0
        map75 = map_scores[5] if len(map_scores) > 5 else map_scores[-1] if map_scores else 0

        return DetectionMetrics(
            num_gt=total_gt,
            num_pred=total_pred,
            num_tp=total_tp_50,
            num_fp=total_fp_50,
            num_fn=total_fn_50,
            precision=precision_50,
            recall=recall_50,
            f1=f1_50,
            map50=map50,
            map75=map75,
            map=map_score,
            per_class=per_class_results,
        )

    def evaluate_single(
        self,
        pred_boxes: np.ndarray,
        pred_scores: np.ndarray,
        pred_classes: np.ndarray,
        gt_boxes: np.ndarray,
        gt_classes: np.ndarray,
        class_names: Optional[Dict[int, str]] = None,
    ) -> DetectionMetrics:
        """Evaluate a single image."""
        return self.evaluate(
            predictions=[{
                'boxes': pred_boxes,
                'scores': pred_scores,
                'classes': pred_classes,
            }],
            ground_truth=[{
                'boxes': gt_boxes,
                'classes': gt_classes,
            }],
            class_names=class_names,
        )


class PerformanceTracker:
    """
    Real-time performance tracking for detection pipeline.

    Tracks latency, FPS, throughput, and detection quality.
    """

    def __init__(self, window_size: int = 100):
        self.window_size = window_size
        self._lock = threading.Lock()

        # Latency tracking
        self._latencies: deque = deque(maxlen=window_size)
        self._preprocessing_times: deque = deque(maxlen=window_size)
        self._inference_times: deque = deque(maxlen=window_size)
        self._postprocessing_times: deque = deque(maxlen=window_size)

        # Frame timing
        self._frame_times: deque = deque(maxlen=window_size)
        self._last_frame_time: Optional[float] = None

        # Detection counts
        self._detection_counts: deque = deque(maxlen=window_size)
        self._hazard_counts: Dict[str, deque] = defaultdict(lambda: deque(maxlen=window_size))

        # Counters
        self.total_frames = 0
        self.total_detections = 0
        self.total_hazards = 0
        self.errors = 0

        logger.info(f"PerformanceTracker initialized with window_size={window_size}")

    def record_frame(
        self,
        total_time_ms: float,
        preprocessing_ms: float = 0,
        inference_ms: float = 0,
        postprocessing_ms: float = 0,
        num_detections: int = 0,
        hazards: Optional[List[Dict[str, Any]]] = None,
    ) -> None:
        """Record frame processing metrics."""
        current_time = time.time()

        with self._lock:
            self._latencies.append(total_time_ms)
            self._preprocessing_times.append(preprocessing_ms)
            self._inference_times.append(inference_ms)
            self._postprocessing_times.append(postprocessing_ms)
            self._detection_counts.append(num_detections)

            # Calculate FPS
            if self._last_frame_time is not None:
                frame_interval = current_time - self._last_frame_time
                if frame_interval > 0:
                    self._frame_times.append(1.0 / frame_interval)
            self._last_frame_time = current_time

            # Count hazards by type
            if hazards:
                for hazard in hazards:
                    h_type = hazard.get('hazard_type', 'unknown')
                    self._hazard_counts[h_type].append(1)
                    self.total_hazards += 1

            self.total_frames += 1
            self.total_detections += num_detections

    def record_error(self) -> None:
        """Record an error."""
        with self._lock:
            self.errors += 1

    def get_stats(self) -> Dict[str, Any]:
        """Get current performance statistics."""
        with self._lock:
            stats = {
                'total_frames': self.total_frames,
                'total_detections': self.total_detections,
                'total_hazards': self.total_hazards,
                'errors': self.errors,
                'error_rate': self.errors / max(1, self.total_frames),
            }

            if self._latencies:
                latencies = list(self._latencies)
                stats['latency'] = {
                    'avg_ms': np.mean(latencies),
                    'min_ms': np.min(latencies),
                    'max_ms': np.max(latencies),
                    'p50_ms': np.percentile(latencies, 50),
                    'p95_ms': np.percentile(latencies, 95),
                    'p99_ms': np.percentile(latencies, 99),
                }

            if self._preprocessing_times:
                stats['preprocessing_ms'] = {
                    'avg': np.mean(self._preprocessing_times),
                    'max': np.max(self._preprocessing_times),
                }

            if self._inference_times:
                stats['inference_ms'] = {
                    'avg': np.mean(self._inference_times),
                    'max': np.max(self._inference_times),
                }

            if self._postprocessing_times:
                stats['postprocessing_ms'] = {
                    'avg': np.mean(self._postprocessing_times),
                    'max': np.max(self._postprocessing_times),
                }

            if self._frame_times:
                fps_list = list(self._frame_times)
                stats['fps'] = {
                    'avg': np.mean(fps_list),
                    'min': np.min(fps_list),
                    'max': np.max(fps_list),
                }

            if self._detection_counts:
                det_counts = list(self._detection_counts)
                stats['detections_per_frame'] = {
                    'avg': np.mean(det_counts),
                    'max': np.max(det_counts),
                    'total': sum(det_counts),
                }

            # Hazard breakdown
            hazard_stats = {}
            for h_type, counts in self._hazard_counts.items():
                if counts:
                    hazard_stats[h_type] = {
                        'count': sum(counts),
                        'rate_per_frame': sum(counts) / max(1, self.total_frames),
                    }
            stats['hazards'] = hazard_stats

            return stats

    def reset(self) -> None:
        """Reset all tracked metrics."""
        with self._lock:
            self._latencies.clear()
            self._preprocessing_times.clear()
            self._inference_times.clear()
            self._postprocessing_times.clear()
            self._frame_times.clear()
            self._detection_counts.clear()
            self._hazard_counts.clear()
            self._last_frame_time = None
            self.total_frames = 0
            self.total_detections = 0
            self.total_hazards = 0
            self.errors = 0


def calculate_fpr(
    predictions: List[Dict[str, Any]],
    ground_truth: List[Dict[str, Any]],
    iou_threshold: float = 0.5,
) -> float:
    """
    Calculate False Positive Rate.

    FPR = FP / (FP + TN) where TN = total_negative_predictions
    In detection: FPR = FP / (FP + TP) = 1 - Precision
    """
    calculator = MetricsCalculator()
    metrics = calculator.evaluate(predictions, ground_truth)

    if metrics.num_fp + metrics.num_tp == 0:
        return 0.0

    return metrics.num_fp / (metrics.num_fp + metrics.num_tp)


def calculate_fnr(
    predictions: List[Dict[str, Any]],
    ground_truth: List[Dict[str, Any]],
    iou_threshold: float = 0.5,
) -> float:
    """Calculate False Negative Rate."""
    calculator = MetricsCalculator()
    metrics = calculator.evaluate(predictions, ground_truth)

    if metrics.num_fn + metrics.num_tp == 0:
        return 0.0

    return metrics.num_fn / (metrics.num_fn + metrics.num_tp)


# Convenience functions
def create_metrics_calculator() -> MetricsCalculator:
    """Create standard COCO metrics calculator."""
    return MetricsCalculator()


def create_performance_tracker(window_size: int = 100) -> PerformanceTracker:
    """Create performance tracker."""
    return PerformanceTracker(window_size)


def create_running_metrics() -> RunningMetrics:
    """Create running metrics for real-time monitoring."""
    return RunningMetrics()