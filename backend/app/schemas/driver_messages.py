"""API contracts for driver text and receipt state."""

from datetime import datetime
from typing import Annotated, Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, EmailStr, Field, StringConstraints, field_validator


class SendDriverText(BaseModel):
    model_config = ConfigDict(extra="forbid")
    recipient_email: Annotated[EmailStr, Field(max_length=255)]
    client_message_id: UUID
    body: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=2000)]

    @field_validator("body")
    @classmethod
    def validate_body(cls, body: str) -> str:
        if "\0" in body:
            raise ValueError("Message contains an unsupported character")
        return body


class DriverPeer(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    email: str
    full_name: str | None


class DriverText(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    sender_id: UUID
    recipient_id: UUID
    body: str
    created_at: datetime
    delivered_at: datetime | None
    read_at: datetime | None


class TextSent(BaseModel):
    peer: DriverPeer
    message: DriverText


class ConversationSummary(BaseModel):
    peer: DriverPeer
    latest: DriverText
    unread_count: int


class DriverInbox(BaseModel):
    conversations: list[ConversationSummary]
    unread_total: int
    pending_delivery_ids: list[UUID]
    has_more: bool


class DriverConversation(BaseModel):
    peer: DriverPeer
    messages: list[DriverText]
    next_before: UUID | None


class TextReceipt(BaseModel):
    model_config = ConfigDict(extra="forbid")
    message_ids: list[UUID] = Field(min_length=1, max_length=100)
    state: Literal["delivered", "read"]
