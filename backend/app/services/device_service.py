"""Heartbeat updates and status derived from server time."""

from datetime import datetime, timedelta
from uuid import UUID

from sqlalchemy import and_, case, or_, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.device import DeviceRecord
from app.schemas.device import DeviceStatus, DeviceType

HEARTBEAT_TIMEOUT = timedelta(seconds=15)
PAUSED_STATUSES = (DeviceStatus.ERROR.value, DeviceStatus.MAINTENANCE.value)


def effective_status(now: datetime):
    device = DeviceRecord
    return case(
        (device.status.in_(PAUSED_STATUSES), device.status),
        (and_(or_(device.vehicle_id.is_not(None), device.device_type == DeviceType.GATEWAY.value),
              device.last_heartbeat_at > now - HEARTBEAT_TIMEOUT),
         DeviceStatus.ONLINE.value),
        else_=DeviceStatus.OFFLINE.value,
    )


async def record_simulated_heartbeats(
    db: AsyncSession, vehicle_ids: list[UUID], timestamp: datetime,
) -> None:
    if not vehicle_ids:
        return
    device = DeviceRecord
    await db.execute(
        update(device)
        .where(
            device.vehicle_id.in_(vehicle_ids),
            device.device_type == DeviceType.SIMULATED.value,
            device.status.not_in(PAUSED_STATUSES),
            device.updated_at <= timestamp,
            or_(device.last_heartbeat_at.is_(None), device.last_heartbeat_at < timestamp),
        )
        .values(last_heartbeat_at=timestamp, updated_at=timestamp, status=DeviceStatus.ONLINE.value)
    )
