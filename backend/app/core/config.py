"""
ROADGUARD 360 - Configuration Management

Centralized configuration using Pydantic Settings.
All environment variables are defined here with validation.
"""

from functools import lru_cache
from typing import List, Optional
from pydantic import Field, field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application settings loaded from environment variables."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    # ============================================
    # APPLICATION
    # ============================================
    APP_NAME: str = "ROADGUARD 360"
    APP_VERSION: str = "0.1.0"
    ENVIRONMENT: str = Field(default="development", pattern="^(development|staging|production)$")
    DEBUG: bool = True
    API_PREFIX: str = "/api/v1"

    # ============================================
    # SERVER
    # ============================================
    HOST: str = "0.0.0.0"
    PORT: int = 8000
    WORKERS: int = 1

    # ============================================
    # CORS
    # ============================================
    CORS_ORIGINS: List[str] | str = Field(
        default=["http://localhost:3000", "http://localhost:3001", "http://127.0.0.1:3000"],
        description="Allowed CORS origins",
    )
    CORS_ALLOW_CREDENTIALS: bool = True
    CORS_ALLOW_METHODS: List[str] = ["*"]
    CORS_ALLOW_HEADERS: List[str] = ["*"]

    # ============================================
    # DATABASE
    # ============================================
    DATABASE_URL: str = Field(
        default="postgresql+asyncpg://roadguard:roadguard@localhost:5432/roadguard",
        description="PostgreSQL async connection string",
    )
    DATABASE_POOL_SIZE: int = 10
    DATABASE_MAX_OVERFLOW: int = 20
    DATABASE_POOL_TIMEOUT: int = 30
    DATABASE_ECHO: bool = False

    # ============================================
    # REDIS
    # ============================================
    REDIS_URL: str = Field(
        default="redis://localhost:6379/0",
        description="Redis connection string",
    )
    REDIS_MAX_CONNECTIONS: int = 50

    # ============================================
    # AUTHENTICATION & SECURITY
    # ============================================
    SECRET_KEY: str = Field(
        default="dev-secret-key-change-in-production",
        min_length=32,
        description="Secret key for JWT signing",
    )
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 30
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7
    PASSWORD_HASH_ROUNDS: int = 12

    # ============================================
    # WEBSOCKET
    # ============================================
    WS_HEARTBEAT_INTERVAL: int = 30
    WS_MAX_MESSAGE_SIZE: int = 1024 * 1024  # 1MB

    # ============================================
    # RATE LIMITING
    # ============================================
    RATE_LIMIT_ENABLED: bool = True
    RATE_LIMIT_REQUESTS: int = 100
    RATE_LIMIT_WINDOW_SECONDS: int = 60

    # ============================================
    # EXTERNAL APIS
    # ============================================
    OPENWEATHER_API_KEY: Optional[str] = None
    MAPBOX_API_KEY: Optional[str] = None
    OSM_NOMINATIM_URL: str = "https://nominatim.openstreetmap.org"

    # ============================================
    # SIMULATION
    # ============================================
    SIMULATION_ENABLED: bool = True
    ALLOW_HOSTED_SIMULATION: bool = False
    SIMULATION_VEHICLE_COUNT: int = 10
    SIMULATION_UPDATE_INTERVAL_MS: int = 1000
    SIMULATION_MAP_BOUNDS_NORTH: float = 40.8
    SIMULATION_MAP_BOUNDS_SOUTH: float = 40.6
    SIMULATION_MAP_BOUNDS_EAST: float = -73.9
    SIMULATION_MAP_BOUNDS_WEST: float = -74.1

    # ============================================
    # AI / COMPUTER VISION (Future Build 3)
    # ============================================
    YOLO_MODEL_PATH: Optional[str] = None
    YOLO_CONFIDENCE_THRESHOLD: float = 0.5
    YOLO_IOU_THRESHOLD: float = 0.45
    CAMERA_FPS: int = 30
    CAMERA_RESOLUTION_WIDTH: int = 640
    CAMERA_RESOLUTION_HEIGHT: int = 480

    # ============================================
    # HARDWARE / V2V (Future Build 5)
    # ============================================
    ESP_NOW_CHANNEL: int = 1
    ESP_NOW_ENCRYPTION: bool = True
    GATEWAY_SERIAL_PORT: Optional[str] = None
    GATEWAY_BAUD_RATE: int = 115200

    # ============================================
    # LOGGING
    # ============================================
    LOG_LEVEL: str = Field(default="INFO", pattern="^(DEBUG|INFO|WARNING|ERROR|CRITICAL)$")
    LOG_FORMAT: str = "json"
    LOG_FILE: Optional[str] = None

    # ============================================
    # MONITORING
    # ============================================
    SENTRY_DSN: Optional[str] = None
    PROMETHEUS_ENABLED: bool = True
    HEALTH_CHECK_ENABLED: bool = True

    # ============================================
    # VALIDATORS
    # ============================================

    @field_validator("CORS_ORIGINS", mode="before")
    @classmethod
    def parse_cors_origins(cls, v: str | List[str]) -> List[str]:
        if isinstance(v, str):
            return [origin.strip() for origin in v.split(",")]
        return v

    @property
    def simulation_available(self) -> bool:
        return self.SIMULATION_ENABLED and (self.ENVIRONMENT == "development" or self.ALLOW_HOSTED_SIMULATION)

    @model_validator(mode="after")
    def validate_deployment_secret(self):
        if self.ENVIRONMENT != "development" and (
            self.SECRET_KEY == "dev-secret-key-change-in-production"
            or "change-in-production" in self.SECRET_KEY.lower()
        ):
            raise ValueError("SECRET_KEY must be changed in production")
        return self


@lru_cache
def get_settings() -> Settings:
    """Get cached settings instance."""
    return Settings()


# Export singleton instance
settings = get_settings()
