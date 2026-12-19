"""Versioned events sent by a gateway on behalf of an enrolled radio."""

from typing import Annotated, Literal
from uuid import UUID

from pydantic import AwareDatetime, BaseModel, ConfigDict, Field, StringConstraints

from app.schemas.hazard import HazardPoint
from app.schemas.telemetry import AccelerationData

MacAddress = Annotated[str, StringConstraints(to_lower=True, pattern=r"^[0-9a-fA-F]{12}$")]


class GatewayNodes(BaseModel):
    model_config = ConfigDict(extra="forbid")
    nodes: dict[MacAddress, UUID] = Field(min_length=1, max_length=6)


class GatewayKey(BaseModel):
    token: str


class RadioPayload(BaseModel):
    model_config = ConfigDict(extra="forbid", allow_inf_nan=False)


class HeartbeatEvent(RadioPayload):
    kind: Literal["heartbeat"]


class RadioAcceleration(AccelerationData):
    model_config = ConfigDict(extra="forbid", allow_inf_nan=False)


class TelemetryEvent(RadioPayload):
    kind: Literal["telemetry"]
    location: HazardPoint
    speed_kph: float = Field(ge=0, le=400)
    heading: float = Field(ge=0, lt=360)
    acceleration: RadioAcceleration | None = None


class HazardEvent(RadioPayload):
    kind: Literal["hazard"]
    hazard_id: UUID


class DeliveryAck(RadioPayload):
    kind: Literal["ack"]
    message_id: UUID


class GatewayEvent(RadioPayload):
    version: Literal[1]
    mac: MacAddress
    event_id: UUID
    timestamp: AwareDatetime
    event: Annotated[HeartbeatEvent | TelemetryEvent | HazardEvent | DeliveryAck, Field(discriminator="kind")]


class GatewayReceipt(BaseModel):
    event_id: UUID
    duplicate: bool = False
    telemetry_id: UUID | None = None
    queued: int = 0
    acknowledged: bool = False


class PendingRadioAlert(BaseModel):
    mac: MacAddress
    message_id: UUID
    hazard_id: UUID
    location: HazardPoint
    severity: Literal["low", "medium", "high", "critical"]
    expires_at: AwareDatetime
