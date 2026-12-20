"""
ROADGUARD 360 - Authentication Routes

Authentication and authorization endpoints.
"""

from datetime import datetime, timezone
from hashlib import sha256
from typing import Optional
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status, Response
from fastapi.security import OAuth2PasswordBearer, OAuth2PasswordRequestForm
from sqlalchemy import delete, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.logging import get_logger
from app.core.security import (
    verify_password,
    get_password_hash,
    create_token_pair,
    decode_token,
)
from app.models.session import RevokedAccessToken
from app.models.user import User
from app.schemas.auth import (
    OperatorProfile,
    OperatorProfileUpdate,
    UserCreate,
    UserRead,
    UserUpdate,
    WorkspacePreferences,
    LoginRequest,
    LoginResponse,
    RefreshTokenRequest,
    RefreshTokenResponse,
    TokenPayload,
)

logger = get_logger(__name__)

router = APIRouter()

# OAuth2 scheme for token extraction
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/v1/auth/login")


async def get_current_user(
    token: str = Depends(oauth2_scheme),
    db: AsyncSession = Depends(get_db),
) -> User:
    """Get current authenticated user from token."""
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )

    payload = decode_token(token)
    if payload is None:
        raise credentials_exception
    revoked = await db.get(RevokedAccessToken, sha256(token.encode()).digest())
    if revoked is not None:
        raise credentials_exception

    user_id = payload.sub
    if user_id is None:
        raise credentials_exception

    user = await db.get(User, user_id)
    if user is None:
        raise credentials_exception

    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Inactive user",
        )

    return user


async def get_current_active_user(
    current_user: User = Depends(get_current_user),
) -> User:
    """Get current active user."""
    if not current_user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Inactive user",
        )
    return current_user


def require_role(*allowed_roles: str):
    """Dependency factory for role-based access control."""
    async def role_checker(current_user: User = Depends(get_current_active_user)) -> User:
        if current_user.role not in allowed_roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Insufficient permissions",
            )
        return current_user
    return role_checker


@router.post(
    "/register",
    response_model=UserRead,
    status_code=status.HTTP_201_CREATED,
    summary="Register a new user",
)
async def register(
    user_data: UserCreate,
    db: AsyncSession = Depends(get_db),
):
    """Register a new user account."""
    # Check if email already exists
    existing = await db.execute(
        select(User).where(User.email == user_data.email)
    )
    if existing.scalar_one_or_none():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Email already registered",
        )

    # Create user
    user = User(
        email=user_data.email,
        full_name=user_data.full_name,
        password_hash=get_password_hash(user_data.password),
        role="driver",
    )
    db.add(user)
    await db.commit()
    await db.refresh(user)

    logger.info("user_registered", user_id=str(user.id), email=user.email, role=user.role)
    return user


@router.post(
    "/login",
    response_model=LoginResponse,
    summary="Login and get access tokens",
)
async def login(
    form_data: OAuth2PasswordRequestForm = Depends(),
    db: AsyncSession = Depends(get_db),
):
    """Authenticate user and return access tokens."""
    # Find user by email
    result = await db.execute(
        select(User).where(User.email == form_data.username)
    )
    user = result.scalar_one_or_none()

    if not user or not verify_password(form_data.password, user.password_hash):
        logger.warning("login_failed", email=form_data.username)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password",
            headers={"WWW-Authenticate": "Bearer"},
        )

    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Account is disabled",
        )

    # Update last login
    from datetime import datetime, timezone
    user.last_login_at = datetime.now(timezone.utc)
    await db.commit()

    # Create tokens
    tokens = create_token_pair(
        user_id=user.id,
        email=user.email,
        role=user.role,
    )

    logger.info("user_login", user_id=str(user.id), email=user.email)
    return LoginResponse(
        access_token=tokens.access_token,
        refresh_token=tokens.refresh_token,
        token_type=tokens.token_type,
        expires_in=tokens.expires_in,
        user=UserRead.model_validate(user),
    )


@router.post(
    "/refresh",
    response_model=RefreshTokenResponse,
    summary="Refresh access token",
)
async def refresh_token(
    request: RefreshTokenRequest,
    db: AsyncSession = Depends(get_db),
):
    """Refresh access token using refresh token."""
    payload = decode_token(request.refresh_token, expected_type="refresh")
    if payload is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid refresh token",
        )

    user = await db.get(User, payload.sub)
    if not user or not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User not found or inactive",
        )

    tokens = create_token_pair(
        user_id=user.id,
        email=user.email,
        role=user.role,
    )

    return RefreshTokenResponse(
        access_token=tokens.access_token,
        token_type=tokens.token_type,
        expires_in=tokens.expires_in,
    )


@router.post(
    "/logout",
    summary="Logout and invalidate token",
)
async def logout(
    token: str = Depends(oauth2_scheme),
    _user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    """Logout user by blacklisting the token."""
    payload = decode_token(token)
    if payload is not None:
        await db.execute(delete(RevokedAccessToken).where(RevokedAccessToken.expires_at < datetime.now(timezone.utc)))
        await db.execute(insert(RevokedAccessToken).values(
            fingerprint=sha256(token.encode()).digest(), expires_at=payload.exp,
        ).on_conflict_do_nothing())
    return {"message": "Successfully logged out"}


@router.get(
    "/me",
    response_model=OperatorProfile,
    summary="Get current user profile",
)
async def get_current_user_profile(
    current_user: User = Depends(get_current_active_user),
):
    """Get current authenticated user's profile."""
    return current_user


@router.patch(
    "/me",
    response_model=OperatorProfile,
    summary="Update current user profile",
)
async def update_current_user(
    user_data: OperatorProfileUpdate,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    """Update current user's profile."""
    update_data = user_data.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(current_user, field, value)

    await db.commit()
    await db.refresh(current_user)

    logger.info("user_profile_updated", user_id=str(current_user.id))
    return current_user


@router.get("/me/workspace-preferences", response_model=WorkspacePreferences)
async def get_workspace_preferences(user: User = Depends(get_current_active_user)):
    return WorkspacePreferences(theme=user.workspace_theme, language=user.workspace_language)


@router.patch("/me/workspace-preferences", response_model=WorkspacePreferences)
async def update_workspace_preferences(
    preferences: WorkspacePreferences,
    user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    if "theme" in preferences.model_fields_set:
        user.workspace_theme = preferences.theme
    if "language" in preferences.model_fields_set:
        user.workspace_language = preferences.language
    await db.commit()
    await db.refresh(user)
    return await get_workspace_preferences(user)


# Admin-only endpoints
@router.get(
    "/users",
    response_model=list[UserRead],
    summary="List all users (admin only)",
    dependencies=[Depends(require_role("admin"))],
)
async def list_users(
    skip: int = 0,
    limit: int = 100,
    db: AsyncSession = Depends(get_db),
):
    """List all users (admin only)."""
    result = await db.execute(
        select(User).offset(skip).limit(limit).order_by(User.created_at.desc())
    )
    return result.scalars().all()


@router.get(
    "/users/{user_id}",
    response_model=UserRead,
    summary="Get user by ID (admin only)",
    dependencies=[Depends(require_role("admin"))],
)
async def get_user(
    user_id: UUID,
    db: AsyncSession = Depends(get_db),
):
    """Get user by ID (admin only)."""
    user = await db.get(User, user_id)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found",
        )
    return user


@router.patch(
    "/users/{user_id}",
    response_model=UserRead,
    summary="Update user (admin only)",
    dependencies=[Depends(require_role("admin"))],
)
async def update_user(
    user_id: UUID,
    user_data: UserUpdate,
    db: AsyncSession = Depends(get_db),
):
    """Update user (admin only)."""
    user = await db.get(User, user_id)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found",
        )

    update_data = user_data.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(user, field, value)

    await db.commit()
    await db.refresh(user)

    logger.info("user_updated_by_admin", user_id=str(user_id), admin_id="TODO")
    return user
