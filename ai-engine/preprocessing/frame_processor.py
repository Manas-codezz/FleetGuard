"""
ROADGUARD 360 - Frame Processor

OpenCV preprocessing utilities for AI detection pipeline:
- Resize with letterboxing (preserves aspect ratio)
- Normalization
- Color space conversion
- Augmentation for training
- Batch preprocessing
"""

import cv2
import numpy as np
import logging
from typing import Tuple, List, Optional, Union, Dict, Any, Generator
from dataclasses import dataclass
from enum import Enum

logger = logging.getLogger(__name__)


class ResizeMethod(str, Enum):
    """Image resize methods."""
    LETTERBOX = "letterbox"      # Preserve aspect ratio with padding
    STRETCH = "stretch"          # Stretch to exact size (distorts)
    CROP = "crop"                # Crop to fill target size
    SCALE_DOWN = "scale_down"    # Scale down only, no upscaling


class ColorSpace(str, Enum):
    """Color space formats."""
    BGR = "bgr"      # OpenCV default
    RGB = "rgb"      # Standard RGB
    GRAY = "gray"    # Grayscale
    HSV = "hsv"      # HSV
    LAB = "lab"      # LAB


@dataclass
class PreprocessingConfig:
    """Configuration for frame preprocessing."""
    target_size: Tuple[int, int] = (640, 640)  # (width, height)
    resize_method: ResizeMethod = ResizeMethod.LETTERBOX
    color_space: ColorSpace = ColorSpace.RGB
    normalize: bool = True
    mean: Tuple[float, float, float] = (0.485, 0.456, 0.406)  # ImageNet mean
    std: Tuple[float, float, float] = (0.229, 0.224, 0.225)   # ImageNet std
    swap_rb: bool = True  # BGR -> RGB
    letterbox_color: Tuple[int, int, int] = (114, 114, 114)  # Padding color
    half_precision: bool = False  # Use float16

    # Augmentation (for training)
    augment: bool = False
    hsv_h_gain: float = 0.015
    hsv_s_gain: float = 0.7
    hsv_v_gain: float = 0.4
    flip_prob: float = 0.5
    mosaic_prob: float = 0.0
    mixup_prob: float = 0.0


@dataclass
class ProcessedFrame:
    """Result of frame preprocessing."""
    tensor: np.ndarray  # Preprocessed tensor (C, H, W) or (N, C, H, W)
    original_shape: Tuple[int, int]  # (height, width)
    processed_shape: Tuple[int, int]  # (height, width)
    scale: float  # Scale factor applied
    padding: Tuple[int, int, int, int]  # (top, bottom, left, right)
    metadata: Dict[str, Any]


class FrameProcessor:
    """
    Frame preprocessing for YOLO inference.

    Handles:
    - Letterbox resize (preserves aspect ratio)
    - Color space conversion (BGR->RGB)
    - Normalization (ImageNet or custom)
    - Batch processing
    - Optional augmentation
    """

    def __init__(self, config: Optional[PreprocessingConfig] = None):
        self.config = config or PreprocessingConfig()
        logger.info(f"FrameProcessor initialized: {self.config.target_size}, "
                    f"method={self.config.resize_method.value}, "
                    f"color_space={self.config.color_space.value}")

    def process(self, frame: np.ndarray) -> ProcessedFrame:
        """
        Preprocess a single frame for inference.

        Args:
            frame: Input frame as numpy array (H, W, C) in BGR format

        Returns:
            ProcessedFrame with tensor and metadata
        """
        original_h, original_w = frame.shape[:2]
        target_w, target_h = self.config.target_size

        # Resize with letterboxing
        if self.config.resize_method == ResizeMethod.LETTERBOX:
            resized_frame, scale, padding = self._letterbox_resize(
                frame, target_w, target_h
            )
        elif self.config.resize_method == ResizeMethod.STRETCH:
            resized_frame = cv2.resize(frame, (target_w, target_h))
            scale = min(target_w / original_w, target_h / original_h)
            padding = (0, 0, 0, 0)
        elif self.config.resize_method == ResizeMethod.CROP:
            resized_frame, scale, padding = self._crop_resize(
                frame, target_w, target_h
            )
        elif self.config.resize_method == ResizeMethod.SCALE_DOWN:
            resized_frame, scale, padding = self._scale_down_only(
                frame, target_w, target_h
            )
        else:
            resized_frame = cv2.resize(frame, (target_w, target_h))
            scale = 1.0
            padding = (0, 0, 0, 0)

        # Color space conversion
        processed_frame = self._convert_color_space(resized_frame)

        # Normalize
        if self.config.normalize:
            processed_frame = self._normalize(processed_frame)

        # Convert to tensor format (C, H, W)
        tensor = self._to_tensor(processed_frame)

        # Half precision
        if self.config.half_precision:
            tensor = tensor.astype(np.float16)

        return ProcessedFrame(
            tensor=tensor,
            original_shape=(original_h, original_w),
            processed_shape=(target_h, target_w),
            scale=scale,
            padding=padding,
            metadata={
                'resize_method': self.config.resize_method.value,
                'color_space': self.config.color_space.value,
                'normalized': self.config.normalize,
            }
        )

    def process_batch(self, frames: List[np.ndarray]) -> List[ProcessedFrame]:
        """Preprocess a batch of frames."""
        return [self.process(frame) for frame in frames]

    def _letterbox_resize(
        self,
        frame: np.ndarray,
        target_w: int,
        target_h: int,
    ) -> Tuple[np.ndarray, float, Tuple[int, int, int, int]]:
        """
        Resize with letterboxing to preserve aspect ratio.

        Returns:
            (resized_frame, scale, padding)
            padding = (top, bottom, left, right)
        """
        h, w = frame.shape[:2]

        # Calculate scale
        scale = min(target_w / w, target_h / h)
        new_w = int(w * scale)
        new_h = int(h * scale)

        # Resize
        resized = cv2.resize(frame, (new_w, new_h), interpolation=cv2.INTER_LINEAR)

        # Calculate padding
        pad_w = target_w - new_w
        pad_h = target_h - new_h
        pad_left = pad_w // 2
        pad_right = pad_w - pad_left
        pad_top = pad_h // 2
        pad_bottom = pad_h - pad_top

        # Apply padding
        color = self.config.letterbox_color
        if len(frame.shape) == 3:
            padded = cv2.copyMakeBorder(
                resized, pad_top, pad_bottom, pad_left, pad_right,
                cv2.BORDER_CONSTANT, value=color
            )
        else:
            padded = cv2.copyMakeBorder(
                resized, pad_top, pad_bottom, pad_left, pad_right,
                cv2.BORDER_CONSTANT, value=color[0]
            )

        padding = (pad_top, pad_bottom, pad_left, pad_right)
        return padded, scale, padding

    def _crop_resize(
        self,
        frame: np.ndarray,
        target_w: int,
        target_h: int,
    ) -> Tuple[np.ndarray, float, Tuple[int, int, int, int]]:
        """Resize and crop to fill target size."""
        h, w = frame.shape[:2]

        # Scale to fill
        scale = max(target_w / w, target_h / h)
        new_w = int(w * scale)
        new_h = int(h * scale)

        resized = cv2.resize(frame, (new_w, new_h), interpolation=cv2.INTER_LINEAR)

        # Center crop
        start_x = (new_w - target_w) // 2
        start_y = (new_h - target_h) // 2
        cropped = resized[start_y:start_y + target_h, start_x:start_x + target_w]

        return cropped, scale, (0, 0, 0, 0)

    def _scale_down_only(
        self,
        frame: np.ndarray,
        target_w: int,
        target_h: int,
    ) -> Tuple[np.ndarray, float, Tuple[int, int, int, int]]:
        """Scale down only, no upscaling. Then letterbox."""
        h, w = frame.shape[:2]

        # Only scale down
        scale_w = target_w / w
        scale_h = target_h / h
        scale = min(scale_w, scale_h, 1.0)  # Never upscale

        if scale < 1.0:
            new_w = int(w * scale)
            new_h = int(h * scale)
            resized = cv2.resize(frame, (new_w, new_h), interpolation=cv2.INTER_AREA)
        else:
            resized = frame
            new_w, new_h = w, h

        # Letterbox to target
        return self._letterbox_resize(resized, target_w, target_h)

    def _convert_color_space(self, frame: np.ndarray) -> np.ndarray:
        """Convert color space."""
        if self.config.color_space == ColorSpace.BGR:
            return frame
        elif self.config.color_space == ColorSpace.RGB:
            if self.config.swap_rb:
                return cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
            return frame
        elif self.config.color_space == ColorSpace.GRAY:
            return cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
        elif self.config.color_space == ColorSpace.HSV:
            return cv2.cvtColor(frame, cv2.COLOR_BGR2HSV)
        elif self.config.color_space == ColorSpace.LAB:
            return cv2.cvtColor(frame, cv2.COLOR_BGR2LAB)
        return frame

    def _normalize(self, frame: np.ndarray) -> np.ndarray:
        """Normalize pixel values to [0, 1] then apply mean/std."""
        # Convert to float32 and scale to [0, 1]
        frame = frame.astype(np.float32) / 255.0

        # Apply mean/std normalization
        mean = np.array(self.config.mean, dtype=np.float32).reshape(1, 1, 3)
        std = np.array(self.config.std, dtype=np.float32).reshape(1, 1, 3)

        frame = (frame - mean) / std
        return frame

    def _to_tensor(self, frame: np.ndarray) -> np.ndarray:
        """Convert HWC to CHW format."""
        if len(frame.shape) == 3:
            return frame.transpose(2, 0, 1)  # HWC -> CHW
        else:
            # Grayscale: add channel dimension
            return frame[np.newaxis, :, :]  # HW -> 1HW

    def denormalize(self, tensor: np.ndarray) -> np.ndarray:
        """Reverse normalization for visualization."""
        # tensor is (C, H, W) or (N, C, H, W)
        is_batch = len(tensor.shape) == 4

        if is_batch:
            mean = np.array(self.config.mean, dtype=np.float32).reshape(1, 3, 1, 1)
            std = np.array(self.config.std, dtype=np.float32).reshape(1, 3, 1, 1)
        else:
            mean = np.array(self.config.mean, dtype=np.float32).reshape(3, 1, 1)
            std = np.array(self.config.std, dtype=np.float32).reshape(3, 1, 1)

        # Denormalize
        frame = tensor * std + mean

        # Clip and convert to uint8
        frame = np.clip(frame * 255, 0, 255).astype(np.uint8)

        # Convert back to HWC
        if is_batch:
            frame = frame.transpose(0, 2, 3, 1)  # NCHW -> NHWC
        else:
            frame = frame.transpose(1, 2, 0)  # CHW -> HWC

        # RGB -> BGR for OpenCV display
        if self.config.color_space == ColorSpace.RGB:
            frame = cv2.cvtColor(frame, cv2.COLOR_RGB2BGR)

        return frame

    def remove_padding(self, tensor: np.ndarray, padding: Tuple[int, int, int, int]) -> np.ndarray:
        """Remove letterbox padding from tensor."""
        pad_top, pad_bottom, pad_left, pad_right = padding

        if pad_top == 0 and pad_bottom == 0 and pad_left == 0 and pad_right == 0:
            return tensor

        h, w = tensor.shape[-2:]

        # Remove padding
        if pad_bottom > 0:
            tensor = tensor[..., pad_top:-pad_bottom, :]
        else:
            tensor = tensor[..., pad_top:, :]

        if pad_right > 0:
            tensor = tensor[..., :, pad_left:-pad_right]
        else:
            tensor = tensor[..., :, pad_left:]

        return tensor

    def scale_coords(
        self,
        coords: np.ndarray,
        processed_shape: Tuple[int, int],
        original_shape: Tuple[int, int],
        padding: Tuple[int, int, int, int],
    ) -> np.ndarray:
        """
        Scale coordinates from processed image back to original.

        Args:
            coords: Coordinates in processed image (x1, y1, x2, y2) or (x, y, w, h)
            processed_shape: (height, width) of processed image
            original_shape: (height, width) of original image
            padding: (top, bottom, left, right) padding applied

        Returns:
            Scaled coordinates in original image space
        """
        pad_top, pad_bottom, pad_left, pad_right = padding
        proc_h, proc_w = processed_shape
        orig_h, orig_w = original_shape

        # Remove padding offset
        coords = coords.copy()
        if len(coords.shape) == 1:
            # Single box
            coords[0] -= pad_left
            coords[1] -= pad_top
            coords[2] -= pad_left
            coords[3] -= pad_top
        else:
            # Multiple boxes
            coords[:, 0] -= pad_left
            coords[:, 1] -= pad_top
            coords[:, 2] -= pad_left
            coords[:, 3] -= pad_top

        # Calculate scale (accounting for letterbox)
        scale = min(proc_w / orig_w, proc_h / orig_h)

        # Scale back
        coords /= scale

        # Clip to original image bounds
        coords = np.clip(coords, 0, [orig_w, orig_h, orig_w, orig_h])

        return coords


class AugmentationPipeline:
    """Data augmentation for training (YOLO-style)."""

    def __init__(self, config: PreprocessingConfig):
        self.config = config

    def augment(self, frame: np.ndarray) -> np.ndarray:
        """Apply augmentations to frame."""
        if not self.config.augment:
            return frame

        # HSV augmentation
        if np.random.random() < 0.5:
            frame = self._hsv_augment(frame)

        # Horizontal flip
        if np.random.random() < self.config.flip_prob:
            frame = cv2.flip(frame, 1)

        return frame

    def _hsv_augment(self, frame: np.ndarray) -> np.ndarray:
        """HSV color space augmentation."""
        hsv = cv2.cvtColor(frame, cv2.COLOR_BGR2HSV).astype(np.float32)

        # Random gains
        h_gain = np.random.uniform(-1, 1) * self.config.hsv_h_gain
        s_gain = np.random.uniform(-1, 1) * self.config.hsv_s_gain
        v_gain = np.random.uniform(-1, 1) * self.config.hsv_v_gain

        hsv[..., 0] = (hsv[..., 0] * (1 + h_gain)) % 180
        hsv[..., 1] = np.clip(hsv[..., 1] * (1 + s_gain), 0, 255)
        hsv[..., 2] = np.clip(hsv[..., 2] * (1 + v_gain), 0, 255)

        return cv2.cvtColor(hsv.astype(np.uint8), cv2.COLOR_HSV2BGR)

    def mosaic(self, frames: List[np.ndarray], target_size: Tuple[int, int]) -> np.ndarray:
        """Create mosaic augmentation from 4 images."""
        if len(frames) != 4:
            return frames[0] if frames else np.zeros((target_size[1], target_size[0], 3), dtype=np.uint8)

        h, w = target_size[1], target_size[0]
        mosaic_img = np.zeros((h * 2, w * 2, 3), dtype=np.uint8)

        for i, frame in enumerate(frames):
            frame = cv2.resize(frame, (w, h))
            x = (i % 2) * w
            y = (i // 2) * h
            mosaic_img[y:y+h, x:x+w] = frame

        # Random crop from mosaic
        crop_x = np.random.randint(0, w)
        crop_y = np.random.randint(0, h)
        return mosaic_img[crop_y:crop_y+h, crop_x:crop_x+w]


def create_processor(
    target_size: Tuple[int, int] = (640, 640),
    resize_method: ResizeMethod = ResizeMethod.LETTERBOX,
    normalize: bool = True,
    half_precision: bool = False,
) -> FrameProcessor:
    """Factory function to create frame processor."""
    config = PreprocessingConfig(
        target_size=target_size,
        resize_method=resize_method,
        normalize=normalize,
        half_precision=half_precision,
    )
    return FrameProcessor(config)


# Utility functions
def draw_detections(
    frame: np.ndarray,
    detections: List[Dict[str, Any]],
    class_names: Dict[int, str],
    colors: Optional[Dict[int, Tuple[int, int, int]]] = None,
    thickness: int = 2,
    font_scale: float = 0.6,
) -> np.ndarray:
    """
    Draw detection boxes and labels on frame.

    Args:
        frame: Input frame (BGR)
        detections: List of detection dicts with keys:
            - bbox: [x1, y1, x2, y2] or [x, y, w, h]
            - confidence: float
            - class_id: int
            - class_name: str (optional)
        class_names: Mapping from class_id to class name
        colors: Optional color map for classes
        thickness: Box line thickness
        font_scale: Font scale for labels

    Returns:
        Annotated frame
    """
    annotated = frame.copy()

    # Default colors (BGR)
    default_colors = {
        0: (0, 255, 0),    # person - green
        1: (255, 0, 0),    # bicycle - blue
        2: (0, 0, 255),    # car - red
        3: (255, 255, 0),  # motorcycle - cyan
        5: (255, 0, 255),  # bus - magenta
        7: (0, 255, 255),  # truck - yellow
    }

    color_map = colors or default_colors

    for det in detections:
        bbox = det['bbox']
        conf = det['confidence']
        cls_id = det['class_id']
        cls_name = det.get('class_name', class_names.get(cls_id, f'class_{cls_id}'))

        # Parse bbox
        if len(bbox) == 4:
            x1, y1, x2, y2 = map(int, bbox)
        else:
            continue

        # Get color
        color = color_map.get(cls_id, (255, 255, 255))

        # Draw box
        cv2.rectangle(annotated, (x1, y1), (x2, y2), color, thickness)

        # Draw label
        label = f"{cls_name} {conf:.2f}"
        (label_w, label_h), baseline = cv2.getTextSize(
            label, cv2.FONT_HERSHEY_SIMPLEX, font_scale, thickness
        )

        # Label background
        cv2.rectangle(
            annotated,
            (x1, y1 - label_h - baseline - 4),
            (x1 + label_w + 4, y1),
            color,
            -1
        )

        # Label text
        cv2.putText(
            annotated,
            label,
            (x1 + 2, y1 - baseline - 2),
            cv2.FONT_HERSHEY_SIMPLEX,
            font_scale,
            (0, 0, 0),
            thickness
        )

    return annotated


def draw_hazard_overlay(
    frame: np.ndarray,
    hazards: List[Dict[str, Any]],
    thickness: int = 3,
) -> np.ndarray:
    """
    Draw hazard-specific overlay with severity colors.

    Args:
        frame: Input frame (BGR)
        hazards: List of hazard dicts with keys:
            - bbox: [x1, y1, x2, y2]
            - hazard_type: str
            - severity: str (low, medium, high, critical)
            - confidence: float
            - distance_m: float (optional)
            - relative_speed_kph: float (optional)
        thickness: Box line thickness

    Returns:
        Annotated frame
    """
    annotated = frame.copy()

    # Severity colors (BGR)
    severity_colors = {
        'low': (0, 255, 0),       # Green
        'medium': (0, 255, 255),  # Yellow
        'high': (0, 165, 255),    # Orange
        'critical': (0, 0, 255),  # Red
    }

    severity_icons = {
        'low': '●',
        'medium': '▲',
        'high': '■',
        'critical': '★',
    }

    for hazard in hazards:
        bbox = hazard.get('bbox', [])
        if len(bbox) != 4:
            continue

        x1, y1, x2, y2 = map(int, bbox)
        severity = hazard.get('severity', 'low')
        hazard_type = hazard.get('hazard_type', 'unknown')
        confidence = hazard.get('confidence', 0.0)
        distance = hazard.get('distance_m')
        rel_speed = hazard.get('relative_speed_kph')

        color = severity_colors.get(severity, (255, 255, 255))
        icon = severity_icons.get(severity, '●')

        # Draw thick box for critical/high
        box_thickness = thickness + (2 if severity in ['high', 'critical'] else 0)
        cv2.rectangle(annotated, (x1, y1), (x2, y2), color, box_thickness)

        # Draw severity badge
        badge_text = f"{icon} {severity.upper()}"
        (tw, th), _ = cv2.getTextSize(badge_text, cv2.FONT_HERSHEY_SIMPLEX, 0.7, 2)
        cv2.rectangle(annotated, (x1, y1 - th - 10), (x1 + tw + 10, y1), color, -1)
        cv2.putText(annotated, badge_text, (x1 + 5, y1 - 5),
                   cv2.FONT_HERSHEY_SIMPLEX, 0.7, (0, 0, 0), 2)

        # Draw info text
        info_lines = [f"{hazard_type} ({confidence:.2f})"]
        if distance is not None:
            info_lines.append(f"Dist: {distance:.1f}m")
        if rel_speed is not None:
            info_lines.append(f"RelSpeed: {rel_speed:.0f}km/h")

        y_offset = y2 + 20
        for line in info_lines:
            (tw, th), _ = cv2.getTextSize(line, cv2.FONT_HERSHEY_SIMPLEX, 0.5, 1)
            cv2.rectangle(annotated, (x1, y_offset), (x1 + tw + 6, y_offset + th + 4), (0, 0, 0), -1)
            cv2.putText(annotated, line, (x1 + 3, y_offset + th + 1),
                       cv2.FONT_HERSHEY_SIMPLEX, 0.5, color, 1)
            y_offset += th + 8

    return annotated


def create_mjpeg_frame(frame: np.ndarray, quality: int = 85) -> bytes:
    """Encode frame as MJPEG for streaming."""
    encode_params = [cv2.IMWRITE_JPEG_QUALITY, quality]
    _, buffer = cv2.imencode('.jpg', frame, encode_params)
    return buffer.tobytes()


def mjpeg_generator(frames: Generator[np.ndarray, None, None], quality: int = 85):
    """Generate MJPEG stream from frame generator."""
    for frame in frames:
        jpeg_data = create_mjpeg_frame(frame, quality)
        yield (b'--frame\r\n'
               b'Content-Type: image/jpeg\r\n'
               b'Content-Length: ' + str(len(jpeg_data)).encode() + b'\r\n\r\n'
               + jpeg_data + b'\r\n')
