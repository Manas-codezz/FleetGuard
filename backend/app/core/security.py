"""
ROADGUARD 360 - Security Utilities

JWT token handling, password hashing, and authentication utilities.
"""

from datetime import datetime, timedelta, timezone
from typing import Optional, Dict, Any, Literal
from uuid import UUID, uuid4

from jose import JWTError, jwt
from passlib.context import CryptContext
from pydantic import BaseModel

from app.core.config import settings


# Password hashing
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")


class TokenData(BaseModel):
    """Decoded JWT token data."""
    sub: UUID
    email: str
    role: str
    vehicle_id: Optional[UUID] = None
    exp: datetime
    iat: datetime
    type: Literal["access", "refresh"] = "access"


class Token(BaseModel):
    """Token response model."""
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    expires_in: int


def verify_password(plain_password: str, hashed_password: str) -> bool:
    """Verify a plain password against its hash."""
    return pwd_context.verify(plain_password, hashed_password)


def get_password_hash(password: str) -> str:
    """Hash a password."""
    return pwd_context.hash(password)


def create_access_token(
    data: Dict[str, Any],
    expires_delta: Optional[timedelta] = None,
) -> str:
    """Create a JWT access token."""
    to_encode = data.copy()
    if expires_delta:
        expire = datetime.now(timezone.utc) + expires_delta
    else:
        expire = datetime.now(timezone.utc) + timedelta(
            minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES
        )
    to_encode.update({"exp": expire, "iat": datetime.now(timezone.utc), "type": "access", "jti": uuid4().hex})
    encoded_jwt = jwt.encode(
        to_encode, settings.SECRET_KEY, algorithm=settings.ALGORITHM
    )
    return encoded_jwt


def create_refresh_token(data: Dict[str, Any]) -> str:
    """Create a JWT refresh token."""
    to_encode = data.copy()
    expire = datetime.now(timezone.utc) + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS)
    to_encode.update({"exp": expire, "iat": datetime.now(timezone.utc), "type": "refresh"})
    encoded_jwt = jwt.encode(
        to_encode, settings.SECRET_KEY, algorithm=settings.ALGORITHM
    )
    return encoded_jwt


def decode_token(token: str, expected_type: Literal["access", "refresh"] = "access") -> Optional[TokenData]:
    """Decode and validate a JWT token."""
    try:
        payload = jwt.decode(
            token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM]
        )
        claims = TokenData(**payload)
        if claims.type != expected_type or is_token_blacklisted(token):
            return None
        return claims
    except (JWTError, ValueError):
        return None


def verify_token(token: str) -> bool:
    """Verify if a token is valid."""
    return decode_token(token) is not None


_token_blacklist: dict[str, datetime] = {}


def blacklist_token(token: str, expires_at: datetime) -> None:
    """Add token to blacklist."""
    now = datetime.now(timezone.utc)
    expired = [value for value, expiry in _token_blacklist.items() if expiry <= now]
    for value in expired:
        _token_blacklist.pop(value, None)
    _token_blacklist[token] = expires_at


def is_token_blacklisted(token: str) -> bool:
    """Check if token is blacklisted."""
    expires_at = _token_blacklist.get(token)
    return expires_at is not None and expires_at > datetime.now(timezone.utc)


def create_token_pair(
    user_id: UUID,
    email: str,
    role: str,
    vehicle_id: Optional[UUID] = None,
) -> Token:
    """Create access and refresh token pair."""
    token_data = {
        "sub": str(user_id),
        "email": email,
        "role": role,
    }
    if vehicle_id:
        token_data["vehicle_id"] = str(vehicle_id)

    access_token = create_access_token(token_data)
    refresh_token = create_refresh_token(token_data)

    return Token(
        access_token=access_token,
        refresh_token=refresh_token,
        expires_in=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
    )
