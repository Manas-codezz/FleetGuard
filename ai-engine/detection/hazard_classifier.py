"""
ROADGUARD 360 - Hazard Classifier

Maps COCO class detections to HazardType enum with severity calculation
based on distance, relative speed, and object type.
"""

import math
import logging
from enum import Enum
from typing import Dict, List, Optional, Tuple, Any
from dataclasses import dataclass
from dataclasses import field

logger = logging.getLogger(__name__)


class HazardType(str, Enum):
    """Road hazard types matching frontend/backend contracts."""
    VEHICLE = "vehicle"
    PEDESTRIAN = "pedestrian"
    BICYCLE = "bicycle"
    MOTORCYCLE = "motorcycle"
    ANIMAL = "animal"
    ROAD_DEBRIS = "road_debris"
    POTHOLE = "pothole"
    FALLEN_OBJECT = "fallen_object"
    CONSTRUCTION = "construction"
    WEATHER_HAZARD = "weather_hazard"
    POOR_VISIBILITY = "poor_visibility"
    SHARP_CURVE = "sharp_curve"
    OTHER = "other"


class HazardSeverity(str, Enum):
    """Hazard severity levels."""
    LOW = "low"
    MEDIUM = "medium"
    HIGH = "high"
    CRITICAL = "critical"


# COCO class ID to HazardType mapping
COCO_TO_HAZARD_MAP: Dict[int, HazardType] = {
    0: HazardType.PEDESTRIAN,      # person
    1: HazardType.BICYCLE,         # bicycle
    2: HazardType.VEHICLE,         # car
    3: HazardType.MOTORCYCLE,      # motorcycle
    4: HazardType.OTHER,           # airplane
    5: HazardType.VEHICLE,         # bus
    6: HazardType.OTHER,           # train
    7: HazardType.VEHICLE,         # truck
    8: HazardType.OTHER,           # boat
    9: HazardType.OTHER,           # traffic light
    10: HazardType.ROAD_DEBRIS,    # fire hydrant
    11: HazardType.ROAD_DEBRIS,    # stop sign
    12: HazardType.ROAD_DEBRIS,    # parking meter
    13: HazardType.ROAD_DEBRIS,    # bench
    14: HazardType.ANIMAL,         # bird
    15: HazardType.ANIMAL,         # cat
    16: HazardType.ANIMAL,         # dog
    17: HazardType.ANIMAL,         # horse
    18: HazardType.ANIMAL,         # sheep
    19: HazardType.ANIMAL,         # cow
    20: HazardType.ANIMAL,         # elephant
    21: HazardType.ANIMAL,         # bear
    22: HazardType.ANIMAL,         # zebra
    23: HazardType.ANIMAL,         # giraffe
    24: HazardType.OTHER,          # backpack
    25: HazardType.ROAD_DEBRIS,    # umbrella
    26: HazardType.OTHER,          # handbag
    27: HazardType.OTHER,          # tie
    28: HazardType.OTHER,          # suitcase
    29: HazardType.OTHER,          # frisbee
    30: HazardType.OTHER,          # skis
    31: HazardType.OTHER,          # snowboard
    32: HazardType.OTHER,          # sports ball
    33: HazardType.OTHER,          # kite
    34: HazardType.OTHER,          # baseball bat
    35: HazardType.OTHER,          # baseball glove
    36: HazardType.OTHER,          # skateboard
    37: HazardType.OTHER,          # surfboard
    37: HazardType.OTHER,          # tennis racket
    39: HazardType.ROAD_DEBRIS,    # bottle
    40: HazardType.ROAD_DEBRIS,    # wine glass
    41: HazardType.ROAD_DEBRIS,    # cup
    42: HazardType.ROAD_DEBRIS,    # fork
    43: HazardType.ROAD_DEBRIS,    # knife
    44: HazardType.ROAD_DEBRIS,    # spoon
    45: HazardType.ROAD_DEBRIS,    # bowl
    46: HazardType.OTHER,          # banana
    47: HazardType.OTHER,          # apple
    48: HazardType.OTHER,          # sandwich
    49: HazardType.OTHER,          # orange
    50: HazardType.OTHER,          # broccoli
    51: HazardType.OTHER,          # carrot
    52: HazardType.OTHER,          # hot dog
    53: HazardType.OTHER,          # pizza
    54: HazardType.OTHER,          # donut
    55: HazardType.OTHER,          # cake
    56: HazardType.ROAD_DEBRIS,    # chair
    57: HazardType.ROAD_DEBRIS,    # couch
    58: HazardType.OTHER,          # potted plant
    59: HazardType.ROAD_DEBRIS,    # bed
    60: HazardType.ROAD_DEBRIS,    # dining table
    61: HazardType.ROAD_DEBRIS,    # toilet
    62: HazardType.OTHER,          # tv
    63: HazardType.OTHER,          # laptop
    64: HazardType.OTHER,          # mouse
    65: HazardType.OTHER,          # remote
    66: HazardType.OTHER,          # keyboard
    67: HazardType.OTHER,          # cell phone
    68: HazardType.OTHER,          # microwave
    69: HazardType.OTHER,          # oven
    70: HazardType.OTHER,          # toaster
    71: HazardType.ROAD_DEBRIS,    # sink
    72: HazardType.ROAD_DEBRIS,    # refrigerator
    73: HazardType.OTHER,          # book
    74: HazardType.OTHER,          # clock
    75: HazardType.OTHER,          # vase
    76: HazardType.OTHER,          # scissors
    77: HazardType.OTHER,          # teddy bear
    78: HazardType.OTHER,          # hair drier
    79: HazardType.OTHER,          # toothbrush
}


# Base severity weights for each hazard type (0-1 scale)
BASE_SEVERITY_WEIGHTS: Dict[HazardType, float] = {
    HazardType.PEDESTRIAN: 0.9,
    HazardType.BICYCLE: 0.7,
    HazardType.MOTORCYCLE: 0.8,
    HazardType.VEHICLE: 0.6,
    HazardType.ANIMAL: 0.7,
    HazardType.ROAD_DEBRIS: 0.5,
    HazardType.POTHOLE: 0.6,
    HazardType.FALLEN_OBJECT: 0.7,
    HazardType.CONSTRUCTION: 0.5,
    HazardType.WEATHER_HAZARD: 0.6,
    HazardType.POOR_VISIBILITY: 0.5,
    HazardType.SHARP_CURVE: 0.4,
    HazardType.OTHER: 0.3,
}


# Distance thresholds for severity escalation (meters)
DISTANCE_THRESHOLDS = {
    'critical': 10.0,   # < 10m = critical
    'high': 25.0,       # 10-25m = high
    'medium': 50.0,     # 25-50m = medium
    'low': 100.0,       # 50-100m = low
    # > 100m = minimal (handled by base weight)
}


# Relative speed thresholds (km/h)
SPEED_THRESHOLDS = {
    'critical': 60.0,   # > 60 km/h relative = critical
    'high': 40.0,       # 40-60 = high
    'medium': 20.0,     # 20-40 = medium
    'low': 10.0,        # 10-20 = low
    # < 10 = minimal
}


@dataclass
class SeverityFactors:
    """Factors contributing to severity calculation."""
    base_weight: float
    distance_factor: float
    speed_factor: float
    confidence_factor: float
    size_factor: float

    def to_dict(self) -> Dict[str, float]:
        return {
            'base_weight': self.base_weight,
            'distance_factor': self.distance_factor,
            'speed_factor': self.speed_factor,
            'confidence_factor': self.confidence_factor,
            'size_factor': self.size_factor,
        }


@dataclass
class HazardClassification:
    """Result of hazard classification."""
    hazard_type: HazardType
    severity: HazardSeverity
    confidence: float
    estimated_distance_m: Optional[float]
    relative_speed_kph: Optional[float]
    severity_score: float  # 0-1 continuous score
    factors: SeverityFactors
    metadata: Dict[str, Any] = field(default_factory=dict)


class HazardClassifier:
    """
    Classifies YOLO detections into road hazards with severity assessment.

    Severity calculation considers:
    1. Base hazard type weight (pedestrian > vehicle > debris)
    2. Distance to object (closer = higher severity)
    3. Relative speed (faster approach = higher severity)
    4. Detection confidence (higher confidence = higher severity)
    5. Object size in frame (larger = closer/higher priority)
    """

    def __init__(
        self,
        focal_length_px: float = 800.0,  # Approximate focal length in pixels
        known_widths: Optional[Dict[int, float]] = None,  # Class ID -> width in meters
        distance_method: str = 'bbox_height',  # 'bbox_height', 'bbox_area', 'monocular'
    ):
        """
        Initialize hazard classifier.

        Args:
            focal_length_px: Camera focal length in pixels (for distance estimation)
            known_widths: Known real-world widths for specific classes (meters)
            distance_method: Method for distance estimation
        """
        self.focal_length_px = focal_length_px
        self.known_widths = known_widths or self._default_known_widths()
        self.distance_method = distance_method

        # Severity calculation weights
        self.weight_base = 0.35
        self.weight_distance = 0.25
        self.weight_speed = 0.20
        self.weight_confidence = 0.10
        self.weight_size = 0.10

        logger.info("HazardClassifier initialized")

    def _default_known_widths(self) -> Dict[int, float]:
        """Default real-world widths for common COCO classes (meters)."""
        return {
            0: 0.5,    # person
            1: 0.6,    # bicycle
            2: 1.8,    # car
            3: 0.8,    # motorcycle
            5: 2.5,    # bus
            7: 2.5,    # truck
            14: 0.3,   # bird
            15: 0.3,   # cat
            16: 0.4,   # dog
            17: 1.5,   # horse
            18: 0.8,   # sheep
            19: 1.5,   # cow
        }

    def classify(
        self,
        class_id: int,
        class_name: str,
        confidence: float,
        bbox_normalized: Tuple[float, float, float, float],  # x, y, w, h (0-1)
        image_shape: Tuple[int, int],  # (height, width)
        vehicle_speed_kph: float = 0.0,
        object_velocity: Optional[Tuple[float, float]] = None,  # (vx, vy) in m/s if available
    ) -> HazardClassification:
        """
        Classify a detection into a hazard with severity.

        Args:
            class_id: COCO class ID
            class_name: COCO class name
            confidence: Detection confidence (0-1)
            bbox_normalized: Normalized bounding box (x, y, w, h)
            image_shape: Image shape (height, width)
            vehicle_speed_kph: Host vehicle speed in km/h
            object_velocity: Object velocity in m/s (vx, vy) if available

        Returns:
            HazardClassification with type, severity, and metadata
        """
        # Map to hazard type
        hazard_type = COCO_TO_HAZARD_MAP.get(class_id, HazardType.OTHER)

        # Get base severity weight
        base_weight = BASE_SEVERITY_WEIGHTS.get(hazard_type, 0.3)

        # Estimate distance
        estimated_distance = self._estimate_distance(
            class_id, bbox_normalized, image_shape
        )

        # Calculate relative speed
        relative_speed = self._calculate_relative_speed(
            vehicle_speed_kph, object_velocity, estimated_distance
        )

        # Calculate severity factors
        factors = self._calculate_severity_factors(
            base_weight=base_weight,
            confidence=confidence,
            distance=estimated_distance,
            relative_speed=relative_speed,
            bbox_normalized=bbox_normalized,
        )

        # Compute final severity score (0-1)
        severity_score = (
            self.weight_base * factors.base_weight +
            self.weight_distance * factors.distance_factor +
            self.weight_speed * factors.speed_factor +
            self.weight_confidence * factors.confidence_factor +
            self.weight_size * factors.size_factor
        )

        # Map to discrete severity level
        severity = self._score_to_severity(severity_score)

        return HazardClassification(
            hazard_type=hazard_type,
            severity=severity,
            confidence=confidence,
            estimated_distance_m=estimated_distance,
            relative_speed_kph=relative_speed,
            severity_score=severity_score,
            factors=factors,
            metadata={
                'class_id': class_id,
                'class_name': class_name,
                'bbox_normalized': bbox_normalized,
                'vehicle_speed_kph': vehicle_speed_kph,
            }
        )

    def _estimate_distance(
        self,
        class_id: int,
        bbox_normalized: Tuple[float, float, float, float],
        image_shape: Tuple[int, int],
    ) -> Optional[float]:
        """
        Estimate distance to object using monocular depth estimation.

        Uses known object width/height and bounding box size in image.
        """
        x, y, w, h = bbox_normalized
        img_height, img_width = image_shape

        # Method 1: Known width + bbox width
        if class_id in self.known_widths:
            known_width = self.known_widths[class_id]
            bbox_width_px = w * img_width
            if bbox_width_px > 0:
                distance = (known_width * self.focal_length_px) / bbox_width_px
                return max(0.5, min(distance, 500.0))  # Clamp to reasonable range

        # Method 2: Known height + bbox height (fallback for people)
        known_heights = {0: 1.7, 1: 1.0, 3: 1.2}  # person, bicycle, motorcycle
        if class_id in known_heights:
            known_height = known_heights[class_id]
            bbox_height_px = h * img_height
            if bbox_height_px > 0:
                distance = (known_height * self.focal_length_px) / bbox_height_px
                return max(0.5, min(distance, 500.0))

        # Method 3: Heuristic based on bbox size (last resort)
        # Assumes average object ~1m wide at 10m distance
        bbox_area = w * h
        if bbox_area > 0:
            # Rough heuristic: area ~ 0.01 at 10m for 1m object
            distance = 10.0 * math.sqrt(0.01 / bbox_area)
            return max(1.0, min(distance, 200.0))

        return None

    def _calculate_relative_speed(
        self,
        vehicle_speed_kph: float,
        object_velocity: Optional[Tuple[float, float]],
        distance: Optional[float],
    ) -> Optional[float]:
        """
        Calculate relative speed between host vehicle and detected object.

        If object velocity is available, computes true relative speed.
        Otherwise, estimates based on host vehicle speed and distance.
        """
        if object_velocity is not None:
            vx, vy = object_velocity
            object_speed_kph = math.sqrt(vx**2 + vy**2) * 3.6  # m/s to km/h

            # Simplified: assume head-on or same direction
            # In practice, would need heading/bearing info
            relative_speed = abs(vehicle_speed_kph - object_speed_kph)
            return relative_speed

        # Estimate: if object is close and we're moving fast, relative speed matters
        if distance is not None and vehicle_speed_kph > 0:
            # Heuristic: closer objects have higher effective relative speed
            # due to faster angular motion
            distance_factor = max(0.1, min(1.0, 50.0 / distance))
            return vehicle_speed_kph * distance_factor

        return None

    def _calculate_severity_factors(
        self,
        base_weight: float,
        confidence: float,
        distance: Optional[float],
        relative_speed: Optional[float],
        bbox_normalized: Tuple[float, float, float, float],
    ) -> SeverityFactors:
        """Calculate individual severity factors (0-1 each)."""

        # Distance factor: closer = higher (1.0 at 0m, 0.0 at >100m)
        if distance is not None:
            if distance <= DISTANCE_THRESHOLDS['critical']:
                distance_factor = 1.0
            elif distance <= DISTANCE_THRESHOLDS['high']:
                distance_factor = 0.8
            elif distance <= DISTANCE_THRESHOLDS['medium']:
                distance_factor = 0.5
            elif distance <= DISTANCE_THRESHOLDS['low']:
                distance_factor = 0.2
            else:
                distance_factor = 0.1
        else:
            distance_factor = 0.3  # Unknown distance = moderate concern

        # Speed factor: higher relative speed = higher severity
        if relative_speed is not None:
            if relative_speed >= SPEED_THRESHOLDS['critical']:
                speed_factor = 1.0
            elif relative_speed >= SPEED_THRESHOLDS['high']:
                speed_factor = 0.8
            elif relative_speed >= SPEED_THRESHOLDS['medium']:
                speed_factor = 0.5
            elif relative_speed >= SPEED_THRESHOLDS['low']:
                speed_factor = 0.2
            else:
                speed_factor = 0.1
        else:
            speed_factor = 0.2  # Unknown speed = low-moderate concern

        # Confidence factor: direct mapping
        confidence_factor = confidence

        # Size factor: larger bbox = closer/higher priority
        _, _, w, h = bbox_normalized
        bbox_area = w * h
        if bbox_area > 0.1:      # > 10% of image
            size_factor = 1.0
        elif bbox_area > 0.05:   # 5-10%
            size_factor = 0.7
        elif bbox_area > 0.01:   # 1-5%
            size_factor = 0.4
        else:
            size_factor = 0.1

        return SeverityFactors(
            base_weight=base_weight,
            distance_factor=distance_factor,
            speed_factor=speed_factor,
            confidence_factor=confidence_factor,
            size_factor=size_factor,
        )

    def _score_to_severity(self, score: float) -> HazardSeverity:
        """Map continuous severity score to discrete level."""
        if score >= 0.75:
            return HazardSeverity.CRITICAL
        elif score >= 0.55:
            return HazardSeverity.HIGH
        elif score >= 0.35:
            return HazardSeverity.MEDIUM
        else:
            return HazardSeverity.LOW

    def classify_batch(
        self,
        detections: List[Dict[str, Any]],
        vehicle_speed_kph: float = 0.0,
    ) -> List[HazardClassification]:
        """Classify multiple detections at once."""
        results = []
        for det in detections:
            classification = self.classify(
                class_id=det['class_id'],
                class_name=det['class_name'],
                confidence=det['confidence'],
                bbox_normalized=det['bbox_normalized'],
                image_shape=det['image_shape'],
                vehicle_speed_kph=vehicle_speed_kph,
            )
            results.append(classification)
        return results

    def update_camera_params(
        self,
        focal_length_px: Optional[float] = None,
        known_widths: Optional[Dict[int, float]] = None,
    ) -> None:
        """Update camera calibration parameters."""
        if focal_length_px is not None:
            self.focal_length_px = focal_length_px
        if known_widths is not None:
            self.known_widths.update(known_widths)
        logger.info(
            f"Updated camera params: focal_length={self.focal_length_px}, "
            f"known_classes={len(self.known_widths)}"
        )


def create_classifier(
    focal_length_px: float = 800.0,
    known_widths: Optional[Dict[int, float]] = None,
) -> HazardClassifier:
    """Factory function to create hazard classifier."""
    return HazardClassifier(
        focal_length_px=focal_length_px,
        known_widths=known_widths,
    )