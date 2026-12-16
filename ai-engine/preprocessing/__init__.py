"""
ROADGUARD 360 - Preprocessing Package

Video source abstraction and frame preprocessing utilities.
"""

from .video_source import (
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

from .frame_processor import (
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

__all__ = [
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
]