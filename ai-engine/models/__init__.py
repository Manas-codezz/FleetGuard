"""
ROADGUARD 360 - Model Management

Model download, loading, version tracking, and registry.
"""

import os
import logging
import hashlib
import json
import time
from pathlib import Path
from typing import Dict, List, Optional, Any, Tuple
from dataclasses import dataclass, field, asdict
from enum import Enum
import threading

logger = logging.getLogger(__name__)


class ModelStatus(str, Enum):
    """Model status."""
    NOT_DOWNLOADED = "not_downloaded"
    DOWNLOADING = "downloading"
    DOWNLOADED = "downloaded"
    LOADING = "loading"
    LOADED = "loaded"
    ERROR = "error"


class ModelFormat(str, Enum):
    """Model file formats."""
    PYTORCH = "pt"
    ONNX = "onnx"
    TENSORRT = "engine"
    OPENVINO = "xml"
    COREML = "mlmodel"


@dataclass
class ModelInfo:
    """Model metadata."""
    name: str
    variant: str  # n, s, m, l, x
    format: ModelFormat
    version: str
    path: str
    size_bytes: int
    checksum: str
    download_url: Optional[str] = None
    description: str = ""
    classes: List[str] = field(default_factory=list)
    input_shape: Tuple[int, int, int] = (3, 640, 640)
    status: ModelStatus = ModelStatus.NOT_DOWNLOADED
    loaded_at: Optional[float] = None
    load_time_ms: Optional[float] = None
    metadata: Dict[str, Any] = field(default_factory=dict)

    def to_dict(self) -> Dict[str, Any]:
        d = asdict(self)
        d['format'] = self.format.value
        d['status'] = self.status.value
        return d

    @classmethod
    def from_dict(cls, data: Dict[str, Any]) -> 'ModelInfo':
        data = data.copy()
        data['format'] = ModelFormat(data['format'])
        data['status'] = ModelStatus(data['status'])
        return cls(**data)


class ModelRegistry:
    """
    Registry for managing AI models.

    Features:
    - Model discovery and download
    - Version tracking
    - Checksum verification
    - Model loading with caching
    - Multi-format support (PyTorch, ONNX, TensorRT, etc.)
    """

    # Default model configurations
    DEFAULT_MODELS = {
        'yolov8n': {
            'variant': 'n',
            'format': ModelFormat.PYTORCH,
            'version': '8.0.0',
            'description': 'YOLOv8 Nano - fastest, least accurate',
            'download_url': 'https://github.com/ultralytics/assets/releases/download/v8.2.0/yolov8n.pt',
            'checksum': None,  # Auto-verified by ultralytics
            'classes': 80,
        },
        'yolov8s': {
            'variant': 's',
            'format': ModelFormat.PYTORCH,
            'version': '8.0.0',
            'description': 'YOLOv8 Small - balanced speed/accuracy',
            'download_url': 'https://github.com/ultralytics/assets/releases/download/v8.2.0/yolov8s.pt',
            'checksum': None,
            'classes': 80,
        },
        'yolov8m': {
            'variant': 'm',
            'format': ModelFormat.PYTORCH,
            'version': '8.0.0',
            'description': 'YOLOv8 Medium - higher accuracy',
            'download_url': 'https://github.com/ultralytics/assets/releases/download/v8.2.0/yolov8m.pt',
            'checksum': None,
            'classes': 80,
        },
        'yolov8l': {
            'variant': 'l',
            'format': ModelFormat.PYTORCH,
            'version': '8.0.0',
            'description': 'YOLOv8 Large - high accuracy',
            'download_url': 'https://github.com/ultralytics/assets/releases/download/v8.2.0/yolov8l.pt',
            'checksum': None,
            'classes': 80,
        },
        'yolov8x': {
            'variant': 'x',
            'format': ModelFormat.PYTORCH,
            'version': '8.0.0',
            'description': 'YOLOv8 Extra Large - highest accuracy',
            'download_url': 'https://github.com/ultralytics/assets/releases/download/v8.2.0/yolov8x.pt',
            'checksum': None,
            'classes': 80,
        },
    }

    def __init__(self, models_dir: Optional[str] = None):
        """
        Initialize model registry.

        Args:
            models_dir: Directory to store models (default: ./models)
        """
        self.models_dir = Path(models_dir or os.environ.get(
            'ROADGUARD_MODELS_DIR',
            Path(__file__).parent.parent / 'models' / 'weights'
        ))
        self.models_dir.mkdir(parents=True, exist_ok=True)

        self._registry: Dict[str, ModelInfo] = {}
        self._loaded_models: Dict[str, Any] = {}
        self._lock = threading.RLock()

        # Load existing registry
        self._load_registry()

        # Register default models
        for name, config in self.DEFAULT_MODELS.items():
            self.register_model(name, **config)

        logger.info(f"ModelRegistry initialized: {self.models_dir}")
        logger.info(f"Registered models: {list(self._registry.keys())}")

    def _load_registry(self) -> None:
        """Load registry from disk."""
        registry_file = self.models_dir / 'registry.json'
        if registry_file.exists():
            try:
                with open(registry_file, 'r') as f:
                    data = json.load(f)
                for name, info in data.items():
                    self._registry[name] = ModelInfo.from_dict(info)
                logger.info(f"Loaded {len(self._registry)} models from registry")
            except Exception as e:
                logger.warning(f"Failed to load registry: {e}")

    def _save_registry(self) -> None:
        """Save registry to disk."""
        registry_file = self.models_dir / 'registry.json'
        try:
            data = {name: info.to_dict() for name, info in self._registry.items()}
            with open(registry_file, 'w') as f:
                json.dump(data, f, indent=2)
        except Exception as e:
            logger.error(f"Failed to save registry: {e}")

    def register_model(
        self,
        name: str,
        variant: str,
        format: ModelFormat,
        version: str,
        description: str = "",
        download_url: Optional[str] = None,
        checksum: Optional[str] = None,
        classes: int = 80,
        input_shape: Tuple[int, int, int] = (3, 640, 640),
    ) -> ModelInfo:
        """Register a model in the registry."""
        with self._lock:
            model_path = self.models_dir / f"{name}.{format.value}"

            info = ModelInfo(
                name=name,
                variant=variant,
                format=format,
                version=version,
                path=str(model_path),
                size_bytes=model_path.stat().st_size if model_path.exists() else 0,
                checksum=checksum or "",
                download_url=download_url,
                description=description,
                classes=[str(i) for i in range(classes)],  # Placeholder
                input_shape=input_shape,
                status=ModelStatus.DOWNLOADED if model_path.exists() else ModelStatus.NOT_DOWNLOADED,
            )

            self._registry[name] = info
            self._save_registry()
            return info

    def get_model_info(self, name: str) -> Optional[ModelInfo]:
        """Get model info by name."""
        return self._registry.get(name)

    def list_models(self) -> List[ModelInfo]:
        """List all registered models."""
        return list(self._registry.values())

    def get_model_path(self, name: str) -> Optional[Path]:
        """Get local path for model."""
        info = self._registry.get(name)
        if info and Path(info.path).exists():
            return Path(info.path)
        return None

    def download_model(self, name: str, force: bool = False) -> bool:
        """
        Download model weights.

        Args:
            name: Model name
            force: Force re-download even if exists

        Returns:
            True if successful
        """
        info = self._registry.get(name)
        if not info:
            logger.error(f"Model not registered: {name}")
            return False

        model_path = Path(info.path)

        if model_path.exists() and not force:
            logger.info(f"Model already exists: {name}")
            info.status = ModelStatus.DOWNLOADED
            self._save_registry()
            return True

        if not info.download_url:
            logger.error(f"No download URL for model: {name}")
            return False

        info.status = ModelStatus.DOWNLOADING
        self._save_registry()

        try:
            import urllib.request
            logger.info(f"Downloading {name} from {info.download_url}")

            # Download with progress
            def progress_hook(block_num, block_size, total_size):
                if total_size > 0:
                    percent = min(100, block_num * block_size * 100 // total_size)
                    if block_num % 100 == 0:
                        logger.debug(f"Download progress: {percent}%")

            urllib.request.urlretrieve(info.download_url, model_path, progress_hook)

            # Verify checksum if provided
            if info.checksum:
                if not self._verify_checksum(model_path, info.checksum):
                    logger.error(f"Checksum verification failed for {name}")
                    model_path.unlink(missing_ok=True)
                    info.status = ModelStatus.ERROR
                    self._save_registry()
                    return False

            # Update info
            info.size_bytes = model_path.stat().st_size
            info.checksum = self._calculate_checksum(model_path)
            info.status = ModelStatus.DOWNLOADED
            self._save_registry()

            logger.info(f"Model downloaded successfully: {name} ({info.size_bytes} bytes)")
            return True

        except Exception as e:
            logger.error(f"Failed to download model {name}: {e}")
            info.status = ModelStatus.ERROR
            model_path.unlink(missing_ok=True)
            self._save_registry()
            return False

    def _calculate_checksum(self, path: Path) -> str:
        """Calculate SHA256 checksum of file."""
        sha256 = hashlib.sha256()
        with open(path, 'rb') as f:
            for chunk in iter(lambda: f.read(8192), b''):
                sha256.update(chunk)
        return sha256.hexdigest()

    def _verify_checksum(self, path: Path, expected: str) -> bool:
        """Verify file checksum."""
        actual = self._calculate_checksum(path)
        return actual == expected

    def load_model(self, name: str, device: Optional[str] = None, **kwargs) -> Any:
        """
        Load model into memory.

        Args:
            name: Model name
            device: Device to load on (cuda, cpu, mps)
            **kwargs: Additional arguments for model loader

        Returns:
            Loaded model object
        """
        with self._lock:
            # Check if already loaded
            cache_key = f"{name}:{device or 'auto'}"
            if cache_key in self._loaded_models:
                logger.debug(f"Returning cached model: {cache_key}")
                return self._loaded_models[cache_key]

            info = self._registry.get(name)
            if not info:
                raise ValueError(f"Model not registered: {name}")

            model_path = Path(info.path)
            if not model_path.exists():
                # Try to download
                if not self.download_model(name):
                    raise FileNotFoundError(f"Model file not found: {model_path}")

            info.status = ModelStatus.LOADING
            self._save_registry()

            try:
                start_time = time.time()

                # Load based on format
                if info.format == ModelFormat.PYTORCH:
                    model = self._load_pytorch(model_path, device, **kwargs)
                elif info.format == ModelFormat.ONNX:
                    model = self._load_onnx(model_path, device, **kwargs)
                elif info.format == ModelFormat.TENSORRT:
                    model = self._load_tensorrt(model_path, device, **kwargs)
                else:
                    raise ValueError(f"Unsupported model format: {info.format}")

                load_time = (time.time() - start_time) * 1000

                info.status = ModelStatus.LOADED
                info.loaded_at = time.time()
                info.load_time_ms = load_time
                self._save_registry()

                self._loaded_models[cache_key] = model
                logger.info(f"Model loaded: {name} in {load_time:.1f}ms on {device or 'auto'}")

                return model

            except Exception as e:
                info.status = ModelStatus.ERROR
                self._save_registry()
                logger.error(f"Failed to load model {name}: {e}")
                raise

    def _load_pytorch(self, path: Path, device: Optional[str], **kwargs) -> Any:
        """Load PyTorch model."""
        from ultralytics import YOLO
        model = YOLO(str(path))
        if device:
            model.to(device)
        return model

    def _load_onnx(self, path: Path, device: Optional[str], **kwargs) -> Any:
        """Load ONNX model."""
        import onnxruntime as ort

        providers = ['CPUExecutionProvider']
        if device and device != 'cpu':
            if device == 'cuda':
                providers.insert(0, 'CUDAExecutionProvider')
            elif device == 'mps':
                providers.insert(0, 'CoreMLExecutionProvider')

        session = ort.InferenceSession(str(path), providers=providers)
        return session

    def _load_tensorrt(self, path: Path, device: Optional[str], **kwargs) -> Any:
        """Load TensorRT engine."""
        # TensorRT loading would require tensorrt package
        # Placeholder for future implementation
        raise NotImplementedError("TensorRT loading not yet implemented")

    def unload_model(self, name: str, device: Optional[str] = None) -> bool:
        """Unload model from memory."""
        with self._lock:
            cache_key = f"{name}:{device or 'auto'}"
            if cache_key in self._loaded_models:
                del self._loaded_models[cache_key]
                logger.info(f"Model unloaded: {cache_key}")
                return True
            return False

    def unload_all(self) -> None:
        """Unload all models."""
        with self._lock:
            self._loaded_models.clear()
            logger.info("All models unloaded")

    def get_loaded_models(self) -> Dict[str, Any]:
        """Get currently loaded models."""
        return self._loaded_models.copy()

    def export_model(
        self,
        name: str,
        format: ModelFormat,
        **kwargs
    ) -> Optional[Path]:
        """
        Export model to different format.

        Args:
            name: Source model name
            format: Target format
            **kwargs: Export options (imgsz, batch, etc.)

        Returns:
            Path to exported model or None
        """
        info = self._registry.get(name)
        if not info:
            logger.error(f"Model not registered: {name}")
            return None

        # Load source model
        model = self.load_model(name)

        try:
            if format == ModelFormat.ONNX:
                export_path = self.models_dir / f"{name}.onnx"
                model.export(format='onnx', **kwargs)
                return export_path
            elif format == ModelFormat.TENSORRT:
                export_path = self.models_dir / f"{name}.engine"
                model.export(format='engine', **kwargs)
                return export_path
            elif format == ModelFormat.OPENVINO:
                export_path = self.models_dir / f"{name}_openvino_model"
                model.export(format='openvino', **kwargs)
                return export_path
            elif format == ModelFormat.COREML:
                export_path = self.models_dir / f"{name}.mlmodel"
                model.export(format='coreml', **kwargs)
                return export_path
            else:
                logger.error(f"Export to {format} not supported")
                return None
        except Exception as e:
            logger.error(f"Model export failed: {e}")
            return None

    def get_model_stats(self) -> Dict[str, Any]:
        """Get registry statistics."""
        total_size = sum(m.size_bytes for m in self._registry.values())
        downloaded = sum(1 for m in self._registry.values() if m.status == ModelStatus.DOWNLOADED)
        loaded = len(self._loaded_models)

        return {
            'total_models': len(self._registry),
            'downloaded': downloaded,
            'loaded': loaded,
            'total_size_bytes': total_size,
            'total_size_mb': total_size / (1024 * 1024),
            'models_dir': str(self.models_dir),
        }


# Global registry instance
_registry: Optional[ModelRegistry] = None
_registry_lock = threading.Lock()


def get_registry(models_dir: Optional[str] = None) -> ModelRegistry:
    """Get global model registry instance."""
    global _registry
    with _registry_lock:
        if _registry is None:
            _registry = ModelRegistry(models_dir)
        return _registry


def register_model(name: str, **kwargs) -> ModelInfo:
    """Register a model in global registry."""
    return get_registry().register_model(name, **kwargs)


def download_model(name: str, force: bool = False) -> bool:
    """Download model via global registry."""
    return get_registry().download_model(name, force)


def load_model(name: str, device: Optional[str] = None, **kwargs) -> Any:
    """Load model via global registry."""
    return get_registry().load_model(name, device, **kwargs)


def list_models() -> List[ModelInfo]:
    """List models via global registry."""
    return get_registry().list_models()


def get_model_info(name: str) -> Optional[ModelInfo]:
    """Get model info via global registry."""
    return get_registry().get_model_info(name)