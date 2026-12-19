"""Run the existing detector and classifier on a bounded sample of a local clip."""

from dataclasses import dataclass
from itertools import islice
from pathlib import Path
from time import perf_counter

from ..preprocessing.video_source import SourceType, VideoSourceConfig, VideoFileSource
from .hazard_classifier import HazardClassification, create_classifier
from .yolo_detector import YOLODetector


@dataclass
class SampledFrame:
    timestamp: float
    processing_time_ms: float
    objects: list[HazardClassification]


def scan_video(
    path: Path, weights: Path, confidence: float, iou: float
) -> list[SampledFrame]:
    """Sample the first frame and approximately one frame per second, up to 20."""
    source = VideoFileSource(VideoSourceConfig(source_type=SourceType.VIDEO_FILE, source_id=str(path)))
    try:
        if not source.open():
            raise ValueError("The uploaded file could not be opened as a video")
        if max(source.config.width, source.config.height) > 4096:
            raise ValueError("Video width and height must be at most 4096 pixels")

        detector = YOLODetector(
            model_path=str(weights), model_name=weights.stem,
            confidence_threshold=confidence, iou_threshold=iou, max_detections=40,
        )
        classifier = create_classifier()
        stride = max(1, min(60, round(source.config.fps or 1)))
        samples = []
        for frame in islice(iter(source.read, None), 0, 20 * stride, stride):
            started = perf_counter()
            # Ultralytics preprocesses raw BGR frames and returns original-frame boxes.
            result = detector.detect(frame.frame)
            height, width = frame.frame.shape[:2]
            objects = []
            for item in result.detections:
                left, top, right, bottom = item.bbox_xyxy
                objects.append(classifier.classify(
                    class_id=item.class_id,
                    class_name=item.class_name,
                    confidence=item.confidence,
                    bbox_normalized=(left / width, top / height, (right - left) / width, (bottom - top) / height),
                    image_shape=(height, width),
                    vehicle_speed_kph=0,
                ))
            samples.append(SampledFrame(frame.timestamp, (perf_counter() - started) * 1000, objects))
        if not samples:
            raise ValueError("No frames could be decoded from the video")
        return samples
    finally:
        source.close()
