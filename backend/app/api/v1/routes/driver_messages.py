"""Authenticated driver conversations, isolated from V2V hazard broadcasts."""

from datetime import datetime, timezone
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import and_, case, func, or_, select, tuple_, update
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.v1.routes.auth import require_role
from app.core.database import get_db
from app.models.driver_message import DriverTextMessage
from app.models.user import User
from app.schemas.driver_messages import (
    ConversationSummary, DriverConversation, DriverInbox, SendDriverText, TextReceipt, TextSent,
)

router = APIRouter()
Driver = Annotated[User, Depends(require_role("driver"))]
DB = Annotated[AsyncSession, Depends(get_db)]
message = DriverTextMessage


@router.post("", response_model=TextSent, status_code=201)
async def send_text(payload: SendDriverText, user: Driver, db: DB):
    recipient = await db.scalar(select(User).where(
        User.email == payload.recipient_email, User.role == "driver", User.is_active.is_(True),
    ))
    if recipient is None:
        raise HTTPException(404, "Driver account not found")
    if recipient.id == user.id:
        raise HTTPException(422, "Choose another driver account")

    record = await db.scalar(insert(message).values(
        sender_id=user.id, recipient_id=recipient.id, body=payload.body,
        client_message_id=payload.client_message_id, created_at=datetime.now(timezone.utc),
    ).on_conflict_do_nothing(constraint="uq_driver_text_sender_request").returning(message))
    if record is None:
        record = await db.scalar(select(message).where(
            message.sender_id == user.id, message.client_message_id == payload.client_message_id,
        ))
        if record.recipient_id != recipient.id or record.body != payload.body:
            raise HTTPException(409, "Message request ID was already used for different text or a different recipient")
    return TextSent(peer=recipient, message=record)


@router.get("/inbox", response_model=DriverInbox)
async def inbox(user: Driver, db: DB, offset: Annotated[int, Query(ge=0)] = 0):
    incoming = message.recipient_id == user.id
    unread = and_(incoming, message.read_at.is_(None))
    peer = case((incoming, message.sender_id), else_=message.recipient_id)
    ranked = select(
        message.id.label("message_id"), peer.label("peer_id"),
        func.count().filter(unread).over(partition_by=peer).label("unread_count"),
        func.row_number().over(partition_by=peer, order_by=(message.created_at.desc(), message.id.desc())).label("rank"),
    ).where(or_(incoming, message.sender_id == user.id)).subquery()
    page_size = 30
    rows = (await db.execute(
        select(User, message, ranked.c.unread_count).select_from(ranked)
        .join(User, User.id == ranked.c.peer_id).join(message, message.id == ranked.c.message_id)
        .where(ranked.c.rank == 1).order_by(message.created_at.desc(), message.id.desc())
        .offset(offset).limit(page_size + 1)
    )).all()
    unread_total = await db.scalar(select(func.count()).select_from(message).where(unread))
    pending = await db.scalars(select(message.id).where(incoming, message.delivered_at.is_(None))
                               .order_by(message.created_at, message.id).limit(100))
    return DriverInbox(
        conversations=[ConversationSummary(peer=peer, latest=row, unread_count=count)
                       for peer, row, count in rows[:page_size]],
        unread_total=unread_total, pending_delivery_ids=list(pending), has_more=len(rows) > page_size,
    )


@router.get("/conversations/{peer_id}", response_model=DriverConversation)
async def conversation(peer_id: UUID, user: Driver, db: DB, before: UUID | None = None):
    scope = or_(
        and_(message.sender_id == user.id, message.recipient_id == peer_id),
        and_(message.sender_id == peer_id, message.recipient_id == user.id),
    )
    peer = await db.scalar(select(User).where(
        User.id == peer_id, select(message.id).where(scope).exists(),
    ))
    if peer is None:
        raise HTTPException(404, "Conversation not found")
    query = select(message).where(scope)
    if before:
        cursor = await db.scalar(select(message).where(scope, message.id == before))
        if cursor is None:
            raise HTTPException(404, "Message cursor not found")
        query = query.where(tuple_(message.created_at, message.id) < tuple_(cursor.created_at, cursor.id))
    limit = 50
    rows = list(await db.scalars(query.order_by(message.created_at.desc(), message.id.desc()).limit(limit + 1)))
    return DriverConversation(peer=peer, messages=rows[:limit], next_before=rows[limit - 1].id if len(rows) > limit else None)


@router.post("/receipts")
async def acknowledge_text(payload: TextReceipt, user: Driver, db: DB):
    now = datetime.now(timezone.utc)
    query = update(message).where(message.recipient_id == user.id, message.id.in_(payload.message_ids))
    if payload.state == "read":
        query = query.where(message.read_at.is_(None)).values(
            delivered_at=func.coalesce(message.delivered_at, now), read_at=now,
        )
    else:
        query = query.where(message.delivered_at.is_(None)).values(delivered_at=now)
    result = await db.execute(query)
    return {"updated": result.rowcount}
