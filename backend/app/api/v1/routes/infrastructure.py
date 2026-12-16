"""
ROADGUARD 360 - Infrastructure Report Routes (Build 4)

Infrastructure issue reporting and management endpoints.
Full implementation for Build 4.
"""

from typing import Optional, List
from uuid import UUID
from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.logging import get_logger
from app.schemas.infrastructure import (
    InfrastructureReport,
    InfrastructureReportCreate,
    InfrastructureReportUpdate,
    InfrastructureReportListResponse,
    InfrastructureIssueType,
    InfrastructureIssueStatus,
)
from app.services.infrastructure_service import InfrastructureReportService, get_infrastructure_service

logger = get_logger(__name__)

router = APIRouter()


@router.get(
    "/reports",
    response_model=InfrastructureReportListResponse,
    summary="List infrastructure reports with filtering and pagination",
)
async def list_infrastructure_reports(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    type: Optional[str] = Query(None),
    status: Optional[str] = Query(None),
    severity: Optional[str] = Query(None),
    bounds: Optional[str] = Query(None, description="GeoJSON bounding box"),
    service: InfrastructureReportService = Depends(get_infrastructure_service),
):
    """Get paginated list of infrastructure reports with optional filters."""
    logger.info("infrastructure_reports_listed", page=page, page_size=page_size)

    reports, total = await service.list_reports(
        page=page,
        page_size=page_size,
        type=type,
        status=status,
        severity=severity,
        bounds=bounds,
    )

    total_pages = (total + page_size - 1) // page_size if total > 0 else 0

    return InfrastructureReportListResponse(
        data=[InfrastructureReport.model_validate(r, from_attributes=True) for r in reports],
        total=total,
        page=page,
        page_size=page_size,
        total_pages=total_pages,
    )


@router.get(
    "/reports/{report_id}",
    response_model=InfrastructureReport,
    summary="Get infrastructure report by ID",
)
async def get_infrastructure_report(
    report_id: UUID,
    service: InfrastructureReportService = Depends(get_infrastructure_service),
):
    """Get infrastructure report details by UUID."""
    logger.info("infrastructure_report_requested", report_id=str(report_id))

    report = await service.get_report(report_id)
    if not report:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Infrastructure report {report_id} not found",
        )

    return InfrastructureReport.model_validate(report, from_attributes=True)


@router.post(
    "/reports",
    response_model=InfrastructureReport,
    status_code=status.HTTP_201_CREATED,
    summary="Create new infrastructure report",
)
async def create_infrastructure_report(
    report_data: InfrastructureReportCreate,
    service: InfrastructureReportService = Depends(get_infrastructure_service),
):
    """Create a new infrastructure issue report."""
    logger.info("infrastructure_report_created", report_type=report_data.type.value)

    report = await service.create_report(report_data)
    return InfrastructureReport.model_validate(report, from_attributes=True)


@router.patch(
    "/reports/{report_id}",
    response_model=InfrastructureReport,
    summary="Update infrastructure report",
)
async def update_infrastructure_report(
    report_id: UUID,
    report_data: InfrastructureReportUpdate,
    service: InfrastructureReportService = Depends(get_infrastructure_service),
):
    """Update infrastructure report information."""
    logger.info("infrastructure_report_updated", report_id=str(report_id))

    report = await service.update_report(report_id, report_data)
    if not report:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Infrastructure report {report_id} not found",
        )

    return InfrastructureReport.model_validate(report, from_attributes=True)


@router.get(
    "/types",
    response_model=List[str],
    summary="List infrastructure issue types",
)
async def list_issue_types():
    """Get list of all infrastructure issue types."""
    return [t.value for t in InfrastructureIssueType]


@router.get(
    "/statuses",
    response_model=List[str],
    summary="List infrastructure issue statuses",
)
async def list_issue_statuses():
    """Get list of all infrastructure issue statuses."""
    return [s.value for s in InfrastructureIssueStatus]


@router.get(
    "/statistics",
    summary="Get infrastructure report statistics",
)
async def get_infrastructure_statistics(
    start_date: Optional[datetime] = Query(None),
    end_date: Optional[datetime] = Query(None),
    service: InfrastructureReportService = Depends(get_infrastructure_service),
):
    """Get infrastructure report statistics."""
    logger.info("infrastructure_statistics_requested")
    return await service.get_statistics(start_date=start_date, end_date=end_date)