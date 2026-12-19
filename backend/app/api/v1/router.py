"""
ROADGUARD 360 - API v1 Router

Main router that includes all API endpoints.
"""

from fastapi import APIRouter

# Import route modules
from app.api.v1.routes import (
    auth,
    vehicles,
    telemetry,
    speed,
    hazards,
    ai_detection,
    risk,
    roads,
    infrastructure,
    authority,
    v2v,
    devices,
    driver_messages,
    gateway,
    gateway_camera,
    simulation,
    hotspots,
)

api_router = APIRouter()

# Include all route modules
api_router.include_router(auth.router, prefix="/auth", tags=["Authentication"])
api_router.include_router(vehicles.router, prefix="/vehicles", tags=["Vehicles"])
api_router.include_router(telemetry.router, prefix="/telemetry", tags=["Telemetry"])
api_router.include_router(speed.router, prefix="/speed", tags=["Speed Intelligence"])
api_router.include_router(hazards.router, prefix="/hazards", tags=["Hazards"])
api_router.include_router(ai_detection.router, prefix="/ai", tags=["AI Detection"])
api_router.include_router(risk.router, prefix="/risk", tags=["Risk Assessment"])
api_router.include_router(roads.router, prefix="/roads", tags=["Road Segments"])
api_router.include_router(infrastructure.router, prefix="/infrastructure", tags=["Infrastructure Reports"])
api_router.include_router(authority.router, prefix="/authority", tags=["Authority Actions"])
api_router.include_router(v2v.router, prefix="/v2v", tags=["V2V Communication"])
api_router.include_router(driver_messages.router, prefix="/driver-messages", tags=["Driver Text"])
api_router.include_router(devices.router, prefix="/devices", tags=["Device Management"])
api_router.include_router(gateway.router, prefix="/gateway", tags=["Gateway"])
api_router.include_router(gateway_camera.router, prefix="/gateway", tags=["Gateway Camera"])
api_router.include_router(simulation.router, prefix="/simulation", tags=["Simulation"])
api_router.include_router(hotspots.router, prefix="/hotspots", tags=["Hotspots"])
