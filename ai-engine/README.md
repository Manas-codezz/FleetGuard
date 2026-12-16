# ROADGUARD 360 - AI Engine

AI Detection Pipeline for road hazard detection using YOLOv8 and OpenCV.

## Overview

The AI Engine provides a complete detection pipeline for Build 3 of ROADGUARD 360:

- **YOLOv8 Detection** - Ultralytics YOLOv8 wrapper with configurable thresholds
- **Hazard Classification** - Maps COCO classes to road hazard types with severity calculation
- **Video Sources** - Abstract interface for webcam, video files, RTSP, HTTP streams, and simulation
- **Frame Preprocessing** - Letterbox resize, normalization, color space conversion
- **Detection Pipeline** - End-to-end processing with MJPEG streaming
- **Model Management** - Registry for model download, versioning, and format conversion
- **Metrics & Evaluation** - mAP, latency, FPR, F1 score tracking

## Installation

```bash
# From backend directory (includes AI dependencies)
pip install -e .[ai]

# Or install AI engine directly
pip install -e ../ai-engine
```

Dependencies:
- ultralytics>=8.2.0
- opencv-python>=4.9.0
- numpy>=1.26.0
- torch>=2.3.0
- torchvision>=0.18.0
- onnxruntime>=1.18.0

## Quick Start

```python
from ai_engine import create_pipeline, SourceType

# Create and start pipeline
pipeline = create_pipeline(
    model_name="yolov8n",
    source_type=SourceType.WEBCAM,
    source_id=0,  # webcam index
    confidence_threshold=0.25,
)

if pipeline.start():
    try:
        while True:
            result = pipeline.get_latest_result(timeout=1.0)
            if result:
                print(f"Frame {result.frame_id}: {len(result.detections)} detections, {len(result.hazards)} hazards")
                
                # Access annotated frame for display/streaming
                if result.annotated_frame is not None:
                    cv2.imshow("Detection", result.annotated_frame)
                    cv2.waitKey(1)
    finally:
        pipeline.stop()
```

## Components

### YOLODetector

```python
from ai_engine.detection import create_detector

detector = create_detector(
    model_name="yolov8n",
    confidence_threshold=0.25,
    iou_threshold=0.45,
    device="cuda",  # or "cpu", "mps"
)

result = detector.detect(image)
for det in result.detections:
    print(f"{det.class_name}: {det.confidence:.2f} at {det.bbox_xyxy}")
```

### HazardClassifier

```python
from ai_engine.detection import create_classifier

classifier = create_classifier(focal_length_px=800.0)

hazard = classifier.classify(
    class_id=0,  # person
    class_name="person",
    confidence=0.9,
    bbox_normalized=(0.1, 0.2, 0.3, 0.4),
    image_shape=(480, 640),
    vehicle_speed_kph=50.0,
)

print(f"Hazard: {hazard.hazard_type.value}, Severity: {hazard.severity.value}")
print(f"Distance: {hazard.estimated_distance_m:.1f}m")
```

### Video Sources

```python
from ai_engine.preprocessing import open_webcam, open_video_file, open_rtsp, open_simulated

# Webcam
source = open_webcam(device_index=0, width=1280, height=720, fps=30)

# Video file
source = open_video_file("path/to/video.mp4", loop=True)

# RTSP stream
source = open_rtsp("rtsp://camera.local/stream", transport="tcp")

# Simulated (for testing)
source = open_simulated(width=640, height=480, fps=30, pattern="moving_objects")

if source.open():
    frame_data = source.read()
    if frame_data:
        print(f"Frame {frame_data.frame_number}: {frame_data.frame.shape}")
    source.close()
```

### Frame Processor

```python
from ai_engine.preprocessing import create_processor, ResizeMethod

processor = create_processor(
    target_size=(640, 640),
    resize_method=ResizeMethod.LETTERBOX,
    normalize=True,
    half_precision=False,
)

processed = processor.process(frame)
print(f"Tensor shape: {processed.tensor.shape}")  # (3, 640, 640)
print(f"Scale: {processed.scale}, Padding: {processed.padding}")

# Scale coordinates back to original
original_coords = processor.scale_coords(
    coords=np.array([x1, y1, x2, y2]),
    processed_shape=processed.processed_shape,
    original_shape=processed.original_shape,
    padding=processed.padding,
)
```

### Detection Pipeline (Full Integration)

```python
from ai_engine import DetectionPipeline, PipelineConfig, SourceType

config = PipelineConfig(
    model_name="yolov8s",
    confidence_threshold=0.3,
    input_size=(640, 640),
    source_type=SourceType.RTSP,
    source_id="rtsp://camera.local/stream",
    enable_annotation=True,
    enable_mjpeg_stream=True,
    on_detection=lambda result: print(f"Detected {len(result.detections)} objects"),
    on_hazard=lambda result: print(f"Hazard: {[h.hazard_type.value for h in result.hazards]}"),
)

pipeline = DetectionPipeline(config)
pipeline.start()

# Get MJPEG frame for streaming
mjpeg_bytes = pipeline.get_mjpeg_frame()

# Or stream via generator
for frame_bytes in pipeline.mjpeg_stream():
    # Send to HTTP response
    pass

pipeline.stop()
```

### Model Registry

```python
from ai_engine.models import get_registry, download_model, load_model

registry = get_registry()

# List available models
for model in registry.list_models():
    print(f"{model.name}: {model.description} ({model.status.value})")

# Download model
download_model("yolov8s")

# Load model
model = load_model("yolov8s", device="cuda")

# Export to ONNX
onnx_path = registry.export_model("yolov8s", ModelFormat.ONNX)
```

### Metrics & Evaluation

```python
from ai_engine.evaluation import create_metrics_calculator, create_performance_tracker

# COCO-style mAP evaluation
calculator = create_metrics_calculator()
metrics = calculator.evaluate(predictions, ground_truth)
print(f"mAP@0.5: {metrics.map50:.3f}, mAP@0.75: {metrics.map75:.3f}")

# Real-time performance tracking
tracker = create_performance_tracker()
tracker.record_frame(total_time_ms=45.2, num_detections=3, hazards=[...])
stats = tracker.get_stats()
print(f"Avg latency: {stats['latency']['avg_ms']:.1f}ms, FPS: {stats['fps']['avg']:.1f}")
```

## Hazard Types Mapping

| COCO Class | Hazard Type | Base Severity |
|------------|-------------|---------------|
| person (0) | pedestrian | 0.9 |
| bicycle (1) | bicycle | 0.7 |
| car (2) | vehicle | 0.6 |
| motorcycle (3) | motorcycle | 0.8 |
| bus (5) | vehicle | 0.6 |
| truck (7) | vehicle | 0.6 |
| bird/cat/dog/etc (14-23) | animal | 0.7 |
| stop sign (11) | road_debris | 0.5 |
| chair/couch/etc (56-60) | road_debris | 0.5 |

## Severity Calculation

Severity is computed from weighted factors:

```
severity_score = 0.35 * base_weight +
                 0.25 * distance_factor +
                 0.20 * speed_factor +
                 0.10 * confidence_factor +
                 0.10 * size_factor
```

- **Distance**: Closer objects = higher severity (<10m critical, 10-25m high, 25-50m medium)
- **Relative Speed**: Faster closing speed = higher severity (>60 km/h critical)
- **Confidence**: Direct mapping
- **Size**: Larger bbox area = closer/higher priority

## MJPEG Streaming

The pipeline supports MJPEG streaming for real-time web display:

```python
# HTTP endpoint example (FastAPI)
@app.get("/stream/{camera_id}")
async def stream(camera_id: str):
    pipeline = get_pipeline(camera_id)
    return StreamingResponse(
        pipeline.mjpeg_stream(),
        media_type="multipart/x-mixed-replace; boundary=frame"
    )
```

WebSocket streaming is also available via `/api/v1/ai/cameras/{camera_id}/stream/ws`.

## Configuration

### PipelineConfig

```python
@dataclass
class PipelineConfig:
    # Model
    model_name: str = "yolov8n"
    confidence_threshold: float = 0.25
    iou_threshold: float = 0.45
    max_detections: int = 300
    device: Optional[str] = None  # auto-detect
    
    # Preprocessing
    input_size: tuple = (640, 640)
    letterbox: bool = True
    normalize: bool = True
    half_precision: bool = False
    
    # Hazard Classification
    focal_length_px: float = 800.0
    vehicle_speed_kph: float = 0.0
    
    # Video Source
    source_type: SourceType = SourceType.SIMULATED
    source_id: Any = "simulated"
    
    # Processing
    process_every_n_frames: int = 1
    max_queue_size: int = 10
    
    # Output
    enable_annotation: bool = True
    enable_mjpeg_stream: bool = True
    mjpeg_quality: int = 85
    
    # Database
    enable_db_storage: bool = False
    db_batch_size: int = 10
```

## Performance Tips

1. **Use appropriate model size**: yolov8n for real-time, yolov8s/m for balance, yolov8l/x for accuracy
2. **Enable half precision** on supported GPUs: `half_precision=True`
3. **Use letterbox resize** to preserve aspect ratio (default)
4. **Adjust process_every_n_frames** for lower FPS requirements
5. **Use TensorRT/ONNX** for production deployment via model registry export
6. **Run detection in separate process** for multi-camera setups

## Architecture

```
VideoSource → FrameProcessor → YOLODetector → HazardClassifier → PipelineResult
                                    ↓
                            [Annotation] → MJPEG Stream
                                    ↓
                            [Database] → AIDetection records
                                    ↓
                            [Hazard Events] → HazardEvent records
```

## Integration with Backend

The AI engine integrates with the ROADGUARD 360 backend via:

- `AIDetectionService` - Business logic for detection CRUD and hazard creation
- `/api/v1/ai/detections` - REST endpoints for detection management
- `/api/v1/ai/cameras/{id}/stream/ws` - WebSocket for real-time annotated stream
- Database models: `AIDetection`, `HazardEvent`

## Testing

```bash
# Run with simulated source
python -m ai_engine.detection.pipeline

# Or use the demo script
python examples/demo_detection.py
```

## License

Part of ROADGUARD 360 project.