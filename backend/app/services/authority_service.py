"""
ROADGUARD 360 - Authority Action Service

Business logic for authority action operations.
"""

import uuid
from datetime import datetime, timezone
from typing import List, Optional, Tuple, Dict, Any
from uuid import UUID

from sqlalchemy import select, func, and_, desc
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.authority import AuthorityAction
from app.schemas.authority import (
    AuthorityActionCreate,
    AuthorityActionUpdate,
    AuthorityActionListResponse,
    AuthorityActionStatus,
)
from fastapi import Depends
from app.core.database import get_db
from app.core.logging import get_logger

logger = get_logger(__name__)


class AuthorityActionService:
    """
    Service for authority action operations.
    """

    def __init__(self, db: AsyncSession):
        self.db = db

    async def create_action(
        self,
        action_data: AuthorityActionCreate,
    ) -> AuthorityAction:
        """Create a new authority action."""
        # Generate action_id if not provided
        action_id = action_data.action_id or f"ACT-{datetime.now().strftime('%Y%m%d')}-{uuid.uuid4().hex[:8].upper()}"

        action = AuthorityAction(
            action_id=action_id,
            type=action_data.type,
            title=action_data.title,
            description=action_data.description,
            location=action_data.location,
            road_segment_id=action_data.road_segment_id,
            related_report_id=action_data.related_report_id,
            requested_by=action_data.requested_by,
            status=action_data.status.value,
            priority=action_data.priority,
            approved_by=action_data.approved_by,
            approved_at=action_data.approved_at,
            completed_at=action_data.completed_at,
            extra_metadata=action_data.metadata,
        )

        self.db.add(action)
        await self.db.flush()
        await self.db.refresh(action)

        logger.info(
            "authority_action_created",
            action_id=action_id,
            type=action_data.type,
            status=action_data.status.value,
        )

        return action

    async def get_action(self, action_id: UUID) -> Optional[AuthorityAction]:
        """Get authority action by UUID."""
        stmt = select(AuthorityAction).where(AuthorityAction.id == action_id)
        result = await self.db.execute(stmt)
        return result.scalar_one_or_none()

    async def get_action_by_action_id(self, action_id: str) -> Optional[AuthorityAction]:
        """Get authority action by human-readable action_id."""
        stmt = select(AuthorityAction).where(AuthorityAction.action_id == action_id)
        result = await self.db.execute(stmt)
        return result.scalar_one_or_none()

    async def list_actions(
        self,
        page: int = 1,
        page_size: int = 20,
        status: Optional[str] = None,
        type: Optional[str] = None,
    ) -> Tuple[List[AuthorityAction], int]:
        """List authority actions with filtering and pagination."""
        stmt = select(AuthorityAction)
        count_stmt = select(func.count(AuthorityAction.id))

        filters = []
        if status:
            filters.append(AuthorityAction.status == status)
        if type:
            filters.append(AuthorityAction.type == type)

        if filters:
            stmt = stmt.where(and_(*filters))
            count_stmt = count_stmt.where(and_(*filters))

        # Get total count
        total_result = await self.db.execute(count_stmt)
        total = total_result.scalar() or 0

        # Apply pagination and ordering
        stmt = stmt.order_by(desc(AuthorityAction.created_at))
        stmt = stmt.offset((page - 1) * page_size).limit(page_size)

        result = await self.db.execute(stmt)
        actions = list(result.scalars().all())

        return actions, total

    async def update_action(
        self,
        action_id: UUID,
        update_data: AuthorityActionUpdate,
    ) -> Optional[AuthorityAction]:
        """Update an authority action."""
        stmt = select(AuthorityAction).where(AuthorityAction.id == action_id)
        result = await self.db.execute(stmt)
        action = result.scalar_one_or_none()

        if not action:
            return None

        # Update fields if provided
        data = update_data.model_dump(exclude_unset=True)

        for field, value in data.items():
            if field == "status" and value is not None:
                setattr(action, field, value.value if hasattr(value, 'value') else value)
            else:
                setattr(action, "extra_metadata" if field == "metadata" else field, value)

        action.updated_at = datetime.now(timezone.utc)

        await self.db.commit()
        await self.db.refresh(action)

        logger.info(
            "authority_action_updated",
            action_id=str(action.id),
            fields=list(data.keys()),
        )

        return action

    async def get_statistics(
        self,
        start_date: Optional[datetime] = None,
        end_date: Optional[datetime] = None,
    ) -> Dict[str, Any]:
        """Get authority action statistics."""
        filters = []
        if start_date:
            filters.append(AuthorityAction.created_at >= start_date)
        if end_date:
            filters.append(AuthorityAction.created_at <= end_date)

        # Total actions
        total_stmt = select(func.count(AuthorityAction.id))
        if filters:
            total_stmt = total_stmt.where(and_(*filters))
        total_result = await self.db.execute(total_stmt)
        total = total_result.scalar() or 0

        # By status
        status_stmt = select(AuthorityAction.status, func.count(AuthorityAction.id)).group_by(AuthorityAction.status)
        if filters:
            status_stmt = status_stmt.where(and_(*filters))
        status_result = await self.db.execute(status_stmt)
        by_status = {row[0]: row[1] for row in status_result.all()}

        # By type
        type_stmt = select(AuthorityAction.type, func.count(AuthorityAction.id)).group_by(AuthorityAction.type)
        if filters:
            type_stmt = type_stmt.where(and_(*filters))
        type_result = await self.db.execute(type_stmt)
        by_type = {row[0]: row[1] for row in type_result.all()}

        # By priority
        priority_stmt = select(AuthorityAction.priority, func.count(AuthorityAction.id)).group_by(AuthorityAction.priority)
        if filters:
            priority_stmt = priority_stmt.where(and_(*filters))
        priority_result = await self.db.execute(priority_stmt)
        by_priority = {row[0]: row[1] for row in priority_result.all()}

        return {
            "total": total,
            "by_status": by_status,
            "by_type": by_type,
            "by_priority": by_priority,
        }


async def get_authority_service(db: AsyncSession = Depends(get_db)) -> AuthorityActionService:
    """Dependency injection for authority action service."""
    return AuthorityActionService(db)
