"""
ROADGUARD 360 - Database Seed Script

Run this script to populate the database with initial development data.
Usage: python -m database.seed.seed
"""

import asyncio
import uuid
import math
from datetime import datetime, timezone
from decimal import Decimal

from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession
from sqlalchemy.orm import sessionmaker

# Import models
import sys
import os
sys.path.append(os.path.join(os.path.dirname(__file__), '..', '..', 'backend'))

from app.core.config import settings
from app.models.user import User
from app.models.vehicle import Vehicle
from app.models.road import RoadSegment
from app.core.security import get_password_hash


async def seed_database():
    """Seed the database with initial data."""
    # Create engine
    if settings.ENVIRONMENT != "development":
        raise RuntimeError("Demo fixtures are only available in development")
    engine = create_async_engine(settings.DATABASE_URL)

    # Create session
    async_session = sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)

    async with async_session() as session:
        # Create demo users
        users = [
            User(
                id=uuid.UUID('11111111-1111-1111-1111-111111111111'),
                email='driver@roadguard.example.com',
                password_hash=get_password_hash('driver123'),
                full_name='Demo Driver',
                role='driver',
                is_active=True,
            ),
            User(
                id=uuid.UUID('22222222-2222-2222-2222-222222222222'),
                email='authority@roadguard.example.com',
                password_hash=get_password_hash('authority123'),
                full_name='Road Authority',
                role='authority',
                is_active=True,
            ),
            User(
                id=uuid.UUID('33333333-3333-3333-3333-333333333333'),
                email='admin@roadguard.example.com',
                password_hash=get_password_hash('admin123'),
                full_name='System Admin',
                role='admin',
                is_active=True,
            ),
        ]

        for user in users:
            if await session.get(User, user.id) is None:
                session.add(user)
        await session.flush()

        # Create demo vehicles
        vehicles = [
            Vehicle(
                id=uuid.UUID('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'),
                vehicle_id='RG-001',
                license_plate='ABC-123',
                vehicle_type='car',
                owner_id=uuid.UUID('11111111-1111-1111-1111-111111111111'),
                status='active',
                capabilities={
                    'has_v2v': True,
                    'has_gps': True,
                    'has_camera': True,
                    'has_imu': True,
                    'max_speed_kph': 180.0,
                },
            ),
            Vehicle(
                id=uuid.UUID('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'),
                vehicle_id='RG-002',
                license_plate='XYZ-789',
                vehicle_type='truck',
                owner_id=uuid.UUID('11111111-1111-1111-1111-111111111111'),
                status='active',
                capabilities={
                    'has_v2v': True,
                    'has_gps': True,
                    'has_camera': False,
                    'has_imu': True,
                    'max_speed_kph': 100.0,
                },
            ),
            Vehicle(
                id=uuid.UUID('cccccccc-cccc-cccc-cccc-cccccccccccc'),
                vehicle_id='RG-003',
                license_plate='MOT-456',
                vehicle_type='motorcycle',
                owner_id=uuid.UUID('11111111-1111-1111-1111-111111111111'),
                status='active',
                capabilities={
                    'has_v2v': True,
                    'has_gps': True,
                    'has_camera': True,
                    'has_imu': True,
                    'max_speed_kph': 200.0,
                },
            ),
            Vehicle(
                id=uuid.UUID('dddddddd-dddd-dddd-dddd-dddddddddddd'),
                vehicle_id='RG-004',
                license_plate='BUS-001',
                vehicle_type='bus',
                owner_id=uuid.UUID('22222222-2222-2222-2222-222222222222'),
                status='active',
                capabilities={
                    'has_v2v': True,
                    'has_gps': True,
                    'has_camera': True,
                    'has_imu': False,
                    'max_speed_kph': 100.0,
                },
            ),
            Vehicle(
                id=uuid.UUID('eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee'),
                vehicle_id='RG-005',
                license_plate='AMB-911',
                vehicle_type='emergency',
                owner_id=uuid.UUID('22222222-2222-2222-2222-222222222222'),
                status='active',
                capabilities={
                    'has_v2v': True,
                    'has_gps': True,
                    'has_camera': True,
                    'has_imu': True,
                    'max_speed_kph': 160.0,
                },
            ),
        ]

        for vehicle in vehicles:
            if await session.get(Vehicle, vehicle.id) is None:
                session.add(vehicle)

        # Create road segments with curvature data
        road_segments = [
            # Highway 101 - Main highway with curves
            RoadSegment(
                id=uuid.UUID('11111111-1111-1111-1111-111111111111'),
                name='HWY-101 Northbound',
                geometry={
                    "type": "LineString",
                    "coordinates": [
                        [-122.4194, 37.7749],
                        [-122.4094, 37.7849],
                        [-122.3994, 37.7949],
                        [-122.3894, 37.8049],
                        [-122.3794, 37.8149],
                    ]
                },
                length_meters=5200.0,
                speed_limit_kph=100,
                road_class='highway',
                lanes=4,
                is_two_way=False,
                curvature={
                    "max_curvature": 0.0117,
                    "avg_curvature": 0.0058,
                    "sharp_curves": [
                        {
                            "location": {"type": "Point", "coordinates": [-122.3994, 37.7949]},
                            "radius_meters": 85.0,
                            "angle_degrees": 45.0,
                            "recommended_speed_kph": 65,
                            "severity": "sharp"
                        },
                        {
                            "location": {"type": "Point", "coordinates": [-122.3894, 37.8049]},
                            "radius_meters": 150.0,
                            "angle_degrees": 30.0,
                            "recommended_speed_kph": 85,
                            "severity": "moderate"
                        }
                    ]
                },
                surface_type='asphalt',
                extra_metadata={"description": "Main highway with sharp curves at km 12 and km 18"},
            ),
            RoadSegment(
                id=uuid.UUID('22222222-2222-2222-2222-222222222222'),
                name='HWY-101 Southbound',
                geometry={
                    "type": "LineString",
                    "coordinates": [
                        [-122.3794, 37.8149],
                        [-122.3894, 37.8049],
                        [-122.3994, 37.7949],
                        [-122.4094, 37.7849],
                        [-122.4194, 37.7749],
                    ]
                },
                length_meters=5200.0,
                speed_limit_kph=100,
                road_class='highway',
                lanes=4,
                is_two_way=False,
                curvature={
                    "max_curvature": 0.0117,
                    "avg_curvature": 0.0058,
                    "sharp_curves": [
                        {
                            "location": {"type": "Point", "coordinates": [-122.3994, 37.7949]},
                            "radius_meters": 85.0,
                            "angle_degrees": 45.0,
                            "recommended_speed_kph": 65,
                            "severity": "sharp"
                        },
                        {
                            "location": {"type": "Point", "coordinates": [-122.4094, 37.7849]},
                            "radius_meters": 200.0,
                            "angle_degrees": 25.0,
                            "recommended_speed_kph": 90,
                            "severity": "mild"
                        }
                    ]
                },
                surface_type='asphalt',
                extra_metadata={"description": "Southbound highway with curves"},
            ),
            # Arterial road with school zone
            RoadSegment(
                id=uuid.UUID('33333333-3333-3333-3333-333333333333'),
                name='Main St - Arterial',
                geometry={
                    "type": "LineString",
                    "coordinates": [
                        [-122.4200, 37.7800],
                        [-122.4150, 37.7850],
                        [-122.4100, 37.7900],
                        [-122.4050, 37.7950],
                    ]
                },
                length_meters=2100.0,
                speed_limit_kph=50,
                road_class='arterial',
                lanes=2,
                is_two_way=True,
                curvature={
                    "max_curvature": 0.004,
                    "avg_curvature": 0.002,
                    "sharp_curves": [
                        {
                            "location": {"type": "Point", "coordinates": [-122.4100, 37.7900]},
                            "radius_meters": 250.0,
                            "angle_degrees": 20.0,
                            "recommended_speed_kph": 45,
                            "severity": "mild"
                        }
                    ]
                },
                surface_type='asphalt',
                extra_metadata={"description": "Urban arterial with school zone at km 1.5"},
            ),
            # Rural road with sharp curves
            RoadSegment(
                id=uuid.UUID('44444444-4444-4444-4444-444444444444'),
                name='Rural Route 9 - Mountain Pass',
                geometry={
                    "type": "LineString",
                    "coordinates": [
                        [-122.5000, 37.7000],
                        [-122.4900, 37.7100],
                        [-122.4800, 37.7200],
                        [-122.4700, 37.7300],
                        [-122.4600, 37.7400],
                    ]
                },
                length_meters=8000.0,
                speed_limit_kph=80,
                road_class='rural',
                lanes=2,
                is_two_way=True,
                curvature={
                    "max_curvature": 0.02,
                    "avg_curvature": 0.01,
                    "sharp_curves": [
                        {
                            "location": {"type": "Point", "coordinates": [-122.4900, 37.7100]},
                            "radius_meters": 50.0,
                            "angle_degrees": 60.0,
                            "recommended_speed_kph": 40,
                            "severity": "extreme"
                        },
                        {
                            "location": {"type": "Point", "coordinates": [-122.4800, 37.7200]},
                            "radius_meters": 70.0,
                            "angle_degrees": 50.0,
                            "recommended_speed_kph": 55,
                            "severity": "sharp"
                        },
                        {
                            "location": {"type": "Point", "coordinates": [-122.4700, 37.7300]},
                            "radius_meters": 100.0,
                            "angle_degrees": 35.0,
                            "recommended_speed_kph": 70,
                            "severity": "moderate"
                        }
                    ]
                },
                surface_type='asphalt',
                extra_metadata={"description": "Mountain pass with multiple hairpin turns"},
            ),
            # Local road
            RoadSegment(
                id=uuid.UUID('55555555-5555-5555-5555-555555555555'),
                name='Oak Avenue - Local',
                geometry={
                    "type": "LineString",
                    "coordinates": [
                        [-122.4300, 37.7700],
                        [-122.4250, 37.7750],
                        [-122.4200, 37.7800],
                    ]
                },
                length_meters=1500.0,
                speed_limit_kph=30,
                road_class='local',
                lanes=2,
                is_two_way=True,
                curvature={
                    "max_curvature": 0.003,
                    "avg_curvature": 0.0015,
                    "sharp_curves": []
                },
                surface_type='asphalt',
                extra_metadata={"description": "Residential local road"},
            ),
            # Collector road
            RoadSegment(
                id=uuid.UUID('66666666-6666-6666-6666-666666666666'),
                name='Elm Blvd - Collector',
                geometry={
                    "type": "LineString",
                    "coordinates": [
                        [-122.4400, 37.7600],
                        [-122.4350, 37.7650],
                        [-122.4300, 37.7700],
                        [-122.4250, 37.7750],
                    ]
                },
                length_meters=3500.0,
                speed_limit_kph=60,
                road_class='collector',
                lanes=2,
                is_two_way=True,
                curvature={
                    "max_curvature": 0.006,
                    "avg_curvature": 0.003,
                    "sharp_curves": [
                        {
                            "location": {"type": "Point", "coordinates": [-122.4300, 37.7700]},
                            "radius_meters": 180.0,
                            "angle_degrees": 30.0,
                            "recommended_speed_kph": 50,
                            "severity": "moderate"
                        }
                    ]
                },
                surface_type='asphalt',
                extra_metadata={"description": "Collector road connecting residential to arterial"},
            ),
        ]

        for segment in road_segments:
            if await session.get(RoadSegment, segment.id) is None:
                session.add(segment)

        await session.commit()
        print("Database seeded successfully!")
        print(f"Created {len(users)} users, {len(vehicles)} vehicles, and {len(road_segments)} road segments")

    await engine.dispose()


if __name__ == '__main__':
    asyncio.run(seed_database())
