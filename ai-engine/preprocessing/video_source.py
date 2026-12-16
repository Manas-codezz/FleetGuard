"""
ROADGUARD 360 - Video Source Abstraction

Abstract camera input supporting webcam, video files, RTSP streams,
and simulated sources with unified interface.
"""

import cv2
import time
import logging
import threading
from abc import ABC, abstractmethod
from enum import Enum
from typing import Optional, Tuple, Generator, Any, Dict
from dataclasses import dataclass
from pathlib import Path
import numpy as np

logger = logging.getLogger(__name__)


class SourceType(str, Enum):
    """Video source types."""
    WEBCAM = "webcam"
    VIDEO_FILE = "video_file"
    RTSP = "rtsp"
    HTTP_STREAM = "http_stream"
    SIMULATED = "simulated"
    IMAGE_SEQUENCE = "image_sequence"


@dataclass
class VideoSourceConfig:
    """Configuration for video source."""
    source_type: SourceType
    source_id: Any  # int for webcam, str for file/RTSP URL
    width: Optional[int] = None
    height: Optional[int] = None
    fps: Optional[float] = None
    buffer_size: int = 1
    timeout_ms: int = 5000
    reconnect_attempts: int = 3
    reconnect_delay_s: float = 1.0

    # RTSP specific
    rtsp_transport: str = "tcp"  # tcp or udp

    # Simulation specific
    simulation_config: Optional[Dict[str, Any]] = None


@dataclass
class FrameData:
    """Frame with metadata."""
    frame: np.ndarray
    timestamp: float
    frame_number: int
    source_id: Any
    metadata: Dict[str, Any]


class VideoSource(ABC):
    """Abstract base class for video sources."""

    def __init__(self, config: VideoSourceConfig):
        self.config = config
        self._is_open = False
        self._frame_count = 0
        self._last_frame_time = 0.0
        self._lock = threading.Lock()

    @abstractmethod
    def open(self) -> bool:
        """Open the video source. Returns True on success."""
        pass

    @abstractmethod
    def read(self) -> Optional[FrameData]:
        """Read next frame. Returns None if no frame available."""
        pass

    @abstractmethod
    def close(self) -> None:
        """Close the video source."""
        pass

    @property
    def is_open(self) -> bool:
        return self._is_open

    @property
    def frame_count(self) -> int:
        return self._frame_count

    def get_properties(self) -> Dict[str, Any]:
        """Get source properties (width, height, fps, etc.)."""
        return {
            'source_type': self.config.source_type.value,
            'source_id': self.config.source_id,
            'width': self.config.width,
            'height': self.config.height,
            'fps': self.config.fps,
            'frame_count': self._frame_count,
        }


class WebcamSource(VideoSource):
    """Webcam / USB camera source."""

    def __init__(self, config: VideoSourceConfig):
        super().__init__(config)
        self._cap: Optional[cv2.VideoCapture] = None
        self._device_index = config.source_id if isinstance(config.source_id, int) else 0

    def open(self) -> bool:
        try:
            self._cap = cv2.VideoCapture(self._device_index)

            if not self._cap.isOpened():
                logger.error(f"Failed to open webcam {self._device_index}")
                return False

            # Set properties if specified
            if self.config.width:
                self._cap.set(cv2.CAP_PROP_FRAME_WIDTH, self.config.width)
            if self.config.height:
                self._cap.set(cv2.CAP_PROP_FRAME_HEIGHT, self.config.height)
            if self.config.fps:
                self._cap.set(cv2.CAP_PROP_FPS, self.config.fps)
            if self.config.buffer_size:
                self._cap.set(cv2.CAP_PROP_BUFFERSIZE, self.config.buffer_size)

            # Verify actual properties
            actual_width = int(self._cap.get(cv2.CAP_PROP_FRAME_WIDTH))
            actual_height = int(self._cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
            actual_fps = self._cap.get(cv2.CAP_PROP_FPS)

            logger.info(
                f"Webcam {self._device_index} opened: "
                f"{actual_width}x{actual_height} @ {actual_fps:.1f}fps"
            )

            self.config.width = actual_width
            self.config.height = actual_height
            self.config.fps = actual_fps

            self._is_open = True
            return True

        except Exception as e:
            logger.error(f"Error opening webcam: {e}")
            return False

    def read(self) -> Optional[FrameData]:
        if not self._is_open or self._cap is None:
            return None

        with self._lock:
            ret, frame = self._cap.read()

        if not ret or frame is None:
            logger.warning("Webcam read failed")
            return None

        self._frame_count += 1
        timestamp = time.time()
        self._last_frame_time = timestamp

        return FrameData(
            frame=frame,
            timestamp=timestamp,
            frame_number=self._frame_count,
            source_id=self._device_index,
            metadata={'source_type': 'webcam'},
        )

    def close(self) -> None:
        if self._cap is not None:
            self._cap.release()
            self._cap = None
        self._is_open = False
        logger.info(f"Webcam {self._device_index} closed")


class VideoFileSource(VideoSource):
    """Video file source (mp4, avi, etc.)."""

    def __init__(self, config: VideoSourceConfig):
        super().__init__(config)
        self._cap: Optional[cv2.VideoCapture] = None
        self._file_path = str(config.source_id)
        self._total_frames = 0
        self._loop = config.simulation_config.get('loop', False) if config.simulation_config else False

    def open(self) -> bool:
        try:
            path = Path(self._file_path)
            if not path.exists():
                logger.error(f"Video file not found: {self._file_path}")
                return False

            self._cap = cv2.VideoCapture(self._file_path)

            if not self._cap.isOpened():
                logger.error(f"Failed to open video file: {self._file_path}")
                return False

            self._total_frames = int(self._cap.get(cv2.CAP_PROP_FRAME_COUNT))
            actual_width = int(self._cap.get(cv2.CAP_PROP_FRAME_WIDTH))
            actual_height = int(self._cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
            actual_fps = self._cap.get(cv2.CAP_PROP_FPS)

            logger.info(
                f"Video file opened: {self._file_path} "
                f"({actual_width}x{actual_height} @ {actual_fps:.1f}fps, "
                f"{self._total_frames} frames)"
            )

            self.config.width = actual_width
            self.config.height = actual_height
            self.config.fps = actual_fps

            self._is_open = True
            return True

        except Exception as e:
            logger.error(f"Error opening video file: {e}")
            return False

    def read(self) -> Optional[FrameData]:
        if not self._is_open or self._cap is None:
            return None

        ret, frame = self._cap.read()

        if not ret or frame is None:
            if self._loop:
                # Loop back to start
                self._cap.set(cv2.CAP_PROP_POS_FRAMES, 0)
                self._frame_count = 0
                ret, frame = self._cap.read()
                if not ret:
                    return None
            else:
                logger.info("End of video file reached")
                return None

        self._frame_count += 1
        timestamp = time.time()
        self._last_frame_time = timestamp

        return FrameData(
            frame=frame,
            timestamp=timestamp,
            frame_number=self._frame_count,
            source_id=self._file_path,
            metadata={
                'source_type': 'video_file',
                'total_frames': self._total_frames,
                'progress': self._frame_count / max(1, self._total_frames),
            },
        )

    def close(self) -> None:
        if self._cap is not None:
            self._cap.release()
            self._cap = None
        self._is_open = False
        logger.info(f"Video file closed: {self._file_path}")

    def seek(self, frame_number: int) -> bool:
        """Seek to specific frame."""
        if self._cap is not None and 0 <= frame_number < self._total_frames:
            self._cap.set(cv2.CAP_PROP_POS_FRAMES, frame_number)
            self._frame_count = frame_number
            return True
        return False

    def get_progress(self) -> float:
        """Get playback progress (0.0 to 1.0)."""
        if self._total_frames > 0:
            return self._frame_count / self._total_frames
        return 0.0


class RTSPSource(VideoSource):
    """RTSP stream source."""

    def __init__(self, config: VideoSourceConfig):
        super().__init__(config)
        self._cap: Optional[cv2.VideoCapture] = None
        self._url = str(config.source_id)
        self._reconnect_count = 0
        self._last_reconnect = 0.0

    def open(self) -> bool:
        try:
            # Set RTSP transport protocol
            if self.config.rtsp_transport == "tcp":
                os.environ['OPENCV_FFMPEG_CAPTURE_OPTIONS'] = 'rtsp_transport;tcp'

            self._cap = cv2.VideoCapture(self._url, cv2.CAP_FFMPEG)

            if not self._cap.isOpened():
                logger.error(f"Failed to open RTSP stream: {self._url}")
                return False

            # Set buffer size to minimize latency
            if self.config.buffer_size:
                self._cap.set(cv2.CAP_PROP_BUFFERSIZE, self.config.buffer_size)

            actual_width = int(self._cap.get(cv2.CAP_PROP_FRAME_WIDTH))
            actual_height = int(self._cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
            actual_fps = self._cap.get(cv2.CAP_PROP_FPS)

            logger.info(
                f"RTSP stream opened: {self._url} "
                f"({actual_width}x{actual_height} @ {actual_fps:.1f}fps)"
            )

            self.config.width = actual_width
            self.config.height = actual_height
            self.config.fps = actual_fps

            self._is_open = True
            self._reconnect_count = 0
            return True

        except Exception as e:
            logger.error(f"Error opening RTSP stream: {e}")
            return False

    def read(self) -> Optional[FrameData]:
        if not self._is_open or self._cap is None:
            return None

        ret, frame = self._cap.read()

        if not ret or frame is None:
            # Attempt reconnection
            if self._attempt_reconnect():
                ret, frame = self._cap.read()
                if not ret or frame is None:
                    return None
            else:
                return None

        self._frame_count += 1
        timestamp = time.time()
        self._last_frame_time = timestamp

        return FrameData(
            frame=frame,
            timestamp=timestamp,
            frame_number=self._frame_count,
            source_id=self._url,
            metadata={'source_type': 'rtsp'},
        )

    def _attempt_reconnect(self) -> bool:
        """Attempt to reconnect to RTSP stream."""
        now = time.time()
        if now - self._last_reconnect < self.config.reconnect_delay_s:
            return False

        if self._reconnect_count >= self.config.reconnect_attempts:
            logger.error(f"Max reconnection attempts reached for {self._url}")
            return False

        logger.warning(f"RTSP reconnection attempt {self._reconnect_count + 1}")
        self._last_reconnect = now
        self._reconnect_count += 1

        self.close()
        time.sleep(self.config.reconnect_delay_s)
        return self.open()

    def close(self) -> None:
        if self._cap is not None:
            self._cap.release()
            self._cap = None
        self._is_open = False
        logger.info(f"RTSP stream closed: {self._url}")


class HTTPSource(VideoSource):
    """HTTP/MJPEG stream source."""

    def __init__(self, config: VideoSourceConfig):
        super().__init__(config)
        self._cap: Optional[cv2.VideoCapture] = None
        self._url = str(config.source_id)

    def open(self) -> bool:
        try:
            self._cap = cv2.VideoCapture(self._url)

            if not self._cap.isOpened():
                logger.error(f"Failed to open HTTP stream: {self._url}")
                return False

            actual_width = int(self._cap.get(cv2.CAP_PROP_FRAME_WIDTH))
            actual_height = int(self._cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
            actual_fps = self._cap.get(cv2.CAP_PROP_FPS)

            logger.info(
                f"HTTP stream opened: {self._url} "
                f"({actual_width}x{actual_height} @ {actual_fps:.1f}fps)"
            )

            self.config.width = actual_width
            self.config.height = actual_height
            self.config.fps = actual_fps

            self._is_open = True
            return True

        except Exception as e:
            logger.error(f"Error opening HTTP stream: {e}")
            return False

    def read(self) -> Optional[FrameData]:
        if not self._is_open or self._cap is None:
            return None

        ret, frame = self._cap.read()

        if not ret or frame is None:
            return None

        self._frame_count += 1
        timestamp = time.time()
        self._last_frame_time = timestamp

        return FrameData(
            frame=frame,
            timestamp=timestamp,
            frame_number=self._frame_count,
            source_id=self._url,
            metadata={'source_type': 'http'},
        )

    def close(self) -> None:
        if self._cap is not None:
            self._cap.release()
            self._cap = None
        self._is_open = False
        logger.info(f"HTTP stream closed: {self._url}")


class SimulatedSource(VideoSource):
    """Simulated video source for testing (generates synthetic frames)."""

    def __init__(self, config: VideoSourceConfig):
        super().__init__(config)
        self._running = False
        self._thread: Optional[threading.Thread] = None
        self._frame_queue: list = []
        self._max_queue = 10

        sim_config = config.simulation_config or {}
        self._width = config.width or sim_config.get('width', 640)
        self._height = config.height or sim_config.get('height', 480)
        self._fps = config.fps or sim_config.get('fps', 30)
        self._frame_duration = 1.0 / self._fps
        self._pattern = sim_config.get('pattern', 'moving_objects')
        self._frame_gen = self._create_frame_generator()

    def _create_frame_generator(self):
        """Create frame generator based on pattern."""
        if self._pattern == 'moving_objects':
            return self._gen_moving_objects()
        elif self._pattern == 'static_scene':
            return self._gen_static_scene()
        elif self._pattern == 'noise':
            return self._gen_noise()
        else:
            return self._gen_moving_objects()

    def _gen_moving_objects(self):
        """Generate frames with moving geometric objects."""
        frame_idx = 0
        while True:
            frame = np.zeros((self._height, self._width, 3), dtype=np.uint8)

            # Draw road-like background
            cv2.rectangle(frame, (0, self._height//2), (self._width, self._height), (50, 50, 50), -1)
            cv2.line(frame, (0, self._height//2), (self._width, self._height//2), (100, 100, 100), 2)

            # Moving car-like rectangle
            car_x = int((frame_idx * 5) % (self._width + 100)) - 50
            car_y = self._height // 2 + 50
            cv2.rectangle(frame, (car_x, car_y), (car_x + 80, car_y + 40), (0, 150, 255), -1)
            cv2.rectangle(frame, (car_x + 10, car_y + 5), (car_x + 30, car_y + 35), (200, 200, 200), -1)

            # Moving pedestrian-like circle
            ped_x = int((frame_idx * 3) % (self._width + 60)) - 30
            ped_y = self._height // 2 + 80
            cv2.circle(frame, (ped_x, ped_y), 15, (0, 255, 150), -1)

            # Add frame number
            cv2.putText(frame, f"Frame: {frame_idx}", (10, 30),
                       cv2.FONT_HERSHEY_SIMPLEX, 0.7, (255, 255, 255), 2)

            frame_idx += 1
            yield frame

    def _gen_static_scene(self):
        """Generate static test scene."""
        frame = np.zeros((self._height, self._width, 3), dtype=np.uint8)
        cv2.rectangle(frame, (0, self._height//2), (self._width, self._height), (50, 50, 50), -1)
        cv2.rectangle(frame, (100, self._height//2 + 50), (180, self._height//2 + 90), (0, 150, 255), -1)
        cv2.circle(frame, (300, self._height//2 + 65), 20, (0, 255, 150), -1)
        cv2.putText(frame, "SIMULATED STATIC SCENE", (50, 50),
                   cv2.FONT_HERSHEY_SIMPLEX, 1, (255, 255, 255), 2)
        while True:
            yield frame.copy()

    def _gen_noise(self):
        """Generate random noise frames."""
        while True:
            frame = np.random.randint(0, 255, (self._height, self._width, 3), dtype=np.uint8)
            yield frame

    def open(self) -> bool:
        self._running = True
        self._thread = threading.Thread(target=self._produce_frames, daemon=True)
        self._thread.start()

        self.config.width = self._width
        self.config.height = self._height
        self.config.fps = self._fps

        self._is_open = True
        logger.info(f"Simulated source opened: {self._width}x{self._height} @ {self._fps}fps")
        return True

    def _produce_frames(self):
        """Background thread to produce frames at target FPS."""
        last_time = time.time()
        for frame in self._frame_gen:
            if not self._running:
                break

            # Rate limiting
            elapsed = time.time() - last_time
            if elapsed < self._frame_duration:
                time.sleep(self._frame_duration - elapsed)

            last_time = time.time()

            frame_data = FrameData(
                frame=frame,
                timestamp=last_time,
                frame_number=self._frame_count,
                source_id='simulated',
                metadata={'source_type': 'simulated', 'pattern': self._pattern},
            )

            with self._lock:
                self._frame_queue.append(frame_data)
                if len(self._frame_queue) > self._max_queue:
                    self._frame_queue.pop(0)
                self._frame_count += 1

    def read(self) -> Optional[FrameData]:
        if not self._is_open:
            return None

        with self._lock:
            if self._frame_queue:
                return self._frame_queue.pop(0)

        return None

    def close(self) -> None:
        self._running = False
        if self._thread is not None:
            self._thread.join(timeout=1.0)
        self._is_open = False
        logger.info("Simulated source closed")


class ImageSequenceSource(VideoSource):
    """Image sequence source (folder of numbered images)."""

    def __init__(self, config: VideoSourceConfig):
        super().__init__(config)
        self._folder = Path(str(config.source_id))
        self._image_files = []
        self._current_index = 0
        self._loop = config.simulation_config.get('loop', False) if config.simulation_config else False

    def open(self) -> bool:
        try:
            if not self._folder.exists() or not self._folder.is_dir():
                logger.error(f"Image folder not found: {self._folder}")
                return False

            # Find image files
            extensions = ('.jpg', '.jpeg', '.png', '.bmp', '.tiff', '.tif')
            self._image_files = sorted([
                f for f in self._folder.iterdir()
                if f.suffix.lower() in extensions
            ])

            if not self._image_files:
                logger.error(f"No images found in {self._folder}")
                return False

            # Read first image to get dimensions
            first_img = cv2.imread(str(self._image_files[0]))
            if first_img is None:
                logger.error(f"Failed to read first image: {self._image_files[0]}")
                return False

            self.config.height, self.config.width = first_img.shape[:2]
            self.config.fps = self.config.fps or 30.0

            logger.info(
                f"Image sequence opened: {self._folder} "
                f"({len(self._image_files)} images, {self.config.width}x{self.config.height})"
            )

            self._is_open = True
            self._current_index = 0
            return True

        except Exception as e:
            logger.error(f"Error opening image sequence: {e}")
            return False

    def read(self) -> Optional[FrameData]:
        if not self._is_open or self._current_index >= len(self._image_files):
            if self._loop:
                self._current_index = 0
            else:
                return None

        img_path = self._image_files[self._current_index]
        frame = cv2.imread(str(img_path))

        if frame is None:
            logger.warning(f"Failed to read image: {img_path}")
            self._current_index += 1
            return self.read()  # Try next

        self._frame_count += 1
        timestamp = time.time()
        self._last_frame_time = timestamp

        frame_data = FrameData(
            frame=frame,
            timestamp=timestamp,
            frame_number=self._frame_count,
            source_id=str(self._folder),
            metadata={
                'source_type': 'image_sequence',
                'filename': img_path.name,
                'index': self._current_index,
                'total': len(self._image_files),
            },
        )

        self._current_index += 1
        return frame_data

    def close(self) -> None:
        self._is_open = False
        logger.info(f"Image sequence closed: {self._folder}")


def create_video_source(config: VideoSourceConfig) -> VideoSource:
    """Factory function to create appropriate video source."""
    source_map = {
        SourceType.WEBCAM: WebcamSource,
        SourceType.VIDEO_FILE: VideoFileSource,
        SourceType.RTSP: RTSPSource,
        SourceType.HTTP_STREAM: HTTPSource,
        SourceType.SIMULATED: SimulatedSource,
        SourceType.IMAGE_SEQUENCE: ImageSequenceSource,
    }

    source_class = source_map.get(config.source_type)
    if source_class is None:
        raise ValueError(f"Unknown source type: {config.source_type}")

    return source_class(config)


# Convenience functions
def open_webcam(device_index: int = 0, width: int = 640, height: int = 480, fps: float = 30) -> WebcamSource:
    """Quick webcam opener."""
    config = VideoSourceConfig(
        source_type=SourceType.WEBCAM,
        source_id=device_index,
        width=width,
        height=height,
        fps=fps,
    )
    source = WebcamSource(config)
    source.open()
    return source


def open_video_file(file_path: str, loop: bool = False) -> VideoFileSource:
    """Quick video file opener."""
    config = VideoSourceConfig(
        source_type=SourceType.VIDEO_FILE,
        source_id=file_path,
        simulation_config={'loop': loop},
    )
    source = VideoFileSource(config)
    source.open()
    return source


def open_rtsp(url: str, transport: str = "tcp") -> RTSPSource:
    """Quick RTSP opener."""
    config = VideoSourceConfig(
        source_type=SourceType.RTSP,
        source_id=url,
        rtsp_transport=transport,
    )
    source = RTSPSource(config)
    source.open()
    return source


def open_simulated(width: int = 640, height: int = 480, fps: float = 30, pattern: str = 'moving_objects') -> SimulatedSource:
    """Quick simulated source opener."""
    config = VideoSourceConfig(
        source_type=SourceType.SIMULATED,
        source_id='simulated',
        width=width,
        height=height,
        fps=fps,
        simulation_config={'pattern': pattern},
    )
    source = SimulatedSource(config)
    source.open()
    return source