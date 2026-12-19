"""
ROADGUARD 360 - Authentication Schemas

Pydantic schemas for authentication and authorization.
"""

from typing import Annotated, Literal, Optional
from uuid import UUID
from datetime import datetime
from pydantic import BaseModel, EmailStr, Field, ConfigDict, StringConstraints, field_validator


class UserBase(BaseModel):
    """Base user schema."""
    email: EmailStr
    full_name: Optional[str] = Field(None, max_length=255)


class UserCreate(UserBase):
    """Schema for creating a user."""
    password: str = Field(..., min_length=8, max_length=100)
    role: str = Field(default="driver", pattern="^(driver|authority|admin)$")


class UserUpdate(BaseModel):
    """Schema for updating a user."""
    full_name: Optional[str] = Field(None, max_length=255)
    is_active: Optional[bool] = None
    role: Optional[str] = Field(None, pattern="^(driver|authority|admin)$")


class UserRead(UserBase):
    """Schema for user response."""
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    role: str
    is_active: bool
    last_login_at: Optional[datetime] = None
    created_at: datetime
    updated_at: datetime


class UserReadWithVehicles(UserRead):
    """User with vehicles."""
    vehicles: list["VehicleRead"] = []


class OperatorProfile(UserRead):
    organization: str | None
    contact_phone: str | None


class OperatorProfileUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    full_name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=255)] | None = None
    organization: Annotated[str, StringConstraints(strip_whitespace=True, max_length=120)] | None = None
    contact_phone: Annotated[
        str, StringConstraints(strip_whitespace=True, max_length=40, pattern=r"^\+?[0-9 ()-]+$"),
    ] | None = None

    @field_validator("full_name", "organization", "contact_phone")
    @classmethod
    def validate_text(cls, value: str | None) -> str | None:
        if value and "\0" in value:
            raise ValueError("Unsupported character")
        return value or None

    @field_validator("contact_phone")
    @classmethod
    def validate_phone(cls, value: str | None) -> str | None:
        if value and not 5 <= sum(character.isdigit() for character in value) <= 20:
            raise ValueError("Enter a contact number with 5 to 20 digits")
        return value


class WorkspacePreferences(BaseModel):
    model_config = ConfigDict(extra="forbid")
    theme: Literal["dark", "light"] | None = None
    language: Literal["en", "hi"] | None = None


class LoginRequest(BaseModel):
    """Login request schema."""
    email: EmailStr
    password: str


class LoginResponse(BaseModel):
    """Login response schema."""
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    expires_in: int
    user: UserRead


class RefreshTokenRequest(BaseModel):
    """Refresh token request."""
    refresh_token: str


class RefreshTokenResponse(BaseModel):
    """Refresh token response."""
    access_token: str
    token_type: str = "bearer"
    expires_in: int


class TokenPayload(BaseModel):
    """JWT token payload."""
    sub: str
    email: str
    role: str
    vehicle_id: Optional[str] = None
    exp: int
    iat: int


# Forward reference resolution
from app.schemas.vehicle import VehicleRead
UserReadWithVehicles.model_rebuild()
