"""
ROADGUARD 360 - Infrastructure Report Service

Business logic for infrastructure report operations.
"""

import uuid
from datetime import datetime, timezone
from typing import List, Optional, Tuple, Dict, Any
from uuid import UUID

from sqlalchemy import select, func, and_, desc, or_
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models.infrastructure import InfrastructureReport
from app.schemas.infrastructure import (
    InfrastructureReportCreate,
    InfrastructureReportUpdate,
    InfrastructureReportListResponse,
    InfrastructureIssueType,
    InfrastructureIssueStatus,
)
from fastapi import Depends
from app.core.database import get_db
from app.core.logging import get_logger

logger = get_logger(__name__)


class InfrastructureReportService:
    """
    Service for infrastructure report operations.
    """

    def __init__(self, db: AsyncSession):
        self.db = db

    async def create_report(
        self,
        report_data: InfrastructureReportCreate,
    ) -> InfrastructureReport:
        """Create a new infrastructure report."""
        # Generate report_id if not provided
        report_id = report_data.report_id or f"INF-{datetime.now().strftime('%Y%m%d')}-{uuid.uuid4().hex[:8].upper()}"

        report = InfrastructureReport(
            report_id=report_id,
            type=report_data.type.value,
            severity=report_data.severity.value,
            location=report_data.location,
            road_segment_id=report_data.road_segment_id,
            reported_by=report_data.reported_by,
            description=report_data.description,
            images=report_data.images,
            status=report_data.status.value,
            assigned_to=report_data.assigned_to,
            verified_at=report_data.verified_at,
            verified_by=report_data.verified_by,
            resolved_at=report_data.resolved_at,
            resolution_notes=report_data.resolution_notes,
            extra_metadata=report_data.metadata,
        )

        self.db.add(report)
        await self.db.flush()
        await self.db.refresh(report)

        logger.info(
            "infrastructure_report_created",
            report_id=report_id,
            type=report_data.type.value,
            severity=report_data.severity.value,
        )

        return report

    async def get_report(self, report_id: UUID) -> Optional[InfrastructureReport]:
        """Get infrastructure report by UUID."""
        stmt = select(InfrastructureReport).where(InfrastructureReport.id == report_id)
        result = await self.db.execute(stmt)
        return result.scalar_one_or_none()

    async def get_report_by_report_id(self, report_id: str) -> Optional[InfrastructureReport]:
        """Get infrastructure report by human-readable report_id."""
        stmt = select(InfrastructureReport).where(InfrastructureReport.report_id == report_id)
        result = await self.db.execute(stmt)
        return result.scalar_one_or_none()

    async def list_reports(
        self,
        page: int = 1,
        page_size: int = 20,
        type: Optional[str] = None,
        status: Optional[str] = None,
        severity: Optional[str] = None,
        bounds: Optional[str] = None,
    ) -> Tuple[List[InfrastructureReport], int]:
        """List infrastructure reports with filtering and pagination."""
        stmt = select(InfrastructureReport)
        count_stmt = select(func.count(InfrastructureReport.id))

        filters = []
        if type:
            filters.append(InfrastructureReport.type == type)
        if status:
            filters.append(InfrastructureReport.status == status)
        if severity:
            filters.append(InfrastructureReport.severity == severity)
        if bounds:
            # TODO: Add spatial filter for bounds (GeoJSON bounding box)
            pass

        if filters:
            stmt = stmt.where(and_(*filters))
            count_stmt = count_stmt.where(and_(*filters))

        # Get total count
        total_result = await self.db.execute(count_stmt)
        total = total_result.scalar() or 0

        # Apply pagination and ordering
        stmt = stmt.order_by(desc(InfrastructureReport.created_at))
        stmt = stmt.offset((page - 1) * page_size).limit(page_size)

        result = await self.db.execute(stmt)
        reports = list(result.scalars().all())

        return reports, total

    async def update_report(
        self,
        report_id: UUID,
        update_data: InfrastructureReportUpdate,
    ) -> Optional[InfrastructureReport]:
        """Update an infrastructure report."""
        stmt = select(InfrastructureReport).where(InfrastructureReport.id == report_id)
        result = await self.db.execute(stmt)
        report = result.scalar_one_or_none()

        if not report:
            return None

        # Update fields if provided
        data = update_data.model_dump(exclude_unset=True)

        for field, value in data.items():
            if field in ("type", "severity", "status") and value is not None:
                # Enum values
                setattr(report, field, value.value if hasattr(value, 'value') else value)
            else:
                setattr(report, "extra_metadata" if field == "metadata" else field, value)

        report.updated_at = datetime.now(timezone.utc)

        await self.db.commit()
        await self.db.refresh(report)

        logger.info(
            "infrastructure_report_updated",
            report_id=str(report.id),
            fields=list(data.keys()),
        )

        return report

    async def get_statistics(
        self,
        start_date: Optional[datetime] = None,
        end_date: Optional[datetime] = None,
    ) -> Dict[str, Any]:
        """Get infrastructure report statistics."""
        filters = []
        if start_date:
            filters.append(InfrastructureReport.created_at >= start_date)
        if end_date:
            filters.append(InfrastructureReport.created_at <= end_date)

        # Total reports
        total_stmt = select(func.count(InfrastructureReport.id))
        if filters:
            total_stmt = total_stmt.where(and_(*filters))
        total_result = await self.db.execute(total_stmt)
        total = total_result.scalar() or 0

        # By status
        status_stmt = select(InfrastructureReport.status, func.count(InfrastructureReport.id)).group_by(InfrastructureReport.status)
        if filters:
            status_stmt = status_stmt.where(and_(*filters))
        status_result = await self.db.execute(status_stmt)
        by_status = {row[0]: row[1] for row in status_result.all()}

        # By type
        type_stmt = select(InfrastructureReport.type, func.count(InfrastructureReport.id)).group_by(InfrastructureReport.type)
        if filters:
            type_stmt = type_stmt.where(and_(*filters))
        type_result = await self.db.execute(type_stmt)
        by_type = {row[0]: row[1] for row in type_result.all()}

        # Avg resolution time (for resolved reports)
        resolved_filter = [InfrastructureReport.status == "resolved"]
        if filters:
            resolved_filter.extend(filters)
        resolved_stmt = select(func.avg(
            func.extract('epoch', InfrastructureReport.resolved_at - InfrastructureReport.created_at) / 3600
        )).where(and_(*resolved_filter))
        resolved_result = await self.db.execute(resolved_stmt)
        avg_resolution_hours = resolved_result.scalar() or 0.0

        return {
            "total": total,
            "by_status": by_status,
            "by_type": by_type,
            "avg_resolution_time_hours": float(avg_resolution_hours),
        }

    async def get_nearby_reports(
        self,
        latitude: float,
        longitude: float,
        radius_meters: float = 1000,
        limit: int = 10,
    ) -> List[InfrastructureReport]:
        """Get reports near a location (simple bounding box filter)."""
        # Simple bounding box filter (approximate)
        lat_delta = radius_meters / 111000  # ~111km per degree latitude
        lng_delta = radius_meters / (111000 * abs(latitude)) if latitude != 0 else radius_meters / 111000

        stmt = select(InfrastructureReport).where(
            and_(
                InfrastructureReport.location['coordinates'][1].astext.cast(float).between(latitude - lat_delta, latitude + lat_delta),
                InfrastructureReport.location['coordinates'][0].astext.cast(float).between(longitude - lng_delta, longitude + lng_delta),
            )
        ).limit(limit)

        result = await self.db.execute(stmt)
        return list(result.scalars().all())


async def get_infrastructure_service(db: AsyncSession = Depends(get_db)) -> InfrastructureReportService:
    """Dependency injection for infrastructure report service."""
    return InfrastructureReportService(db)
