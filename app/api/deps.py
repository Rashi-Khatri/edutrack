import uuid
from typing import AsyncGenerator, Callable, List, Optional
from fastapi import Depends, Header, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload
from app.core.exceptions import (
    InvalidCredentialsException,
    PermissionDeniedException,
    StudentSelfAccessViolationException,
    TenantNotFoundException,
)
from app.core.security import decode_access_token
from app.database import async_session_maker
from app.models.tenant import Tenant
from app.models.user import User, UserRole

bearer_scheme = HTTPBearer(auto_error=False)


async def get_db() -> AsyncGenerator[AsyncSession, None]:
    """Provides an isolated database session per request."""
    async with async_session_maker() as session:
        try:
            yield session
            await session.commit()
        except Exception:
            await session.rollback()
            raise
        finally:
            await session.close()


async def get_current_user(
    auth: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme),
    db: AsyncSession = Depends(get_db),
) -> User:
    """
    Validates JWT access token, enforces active status, and loads tenant & student profile.
    """
    if not auth or not auth.credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication token required",
            headers={"WWW-Authenticate": "Bearer"},
        )

    try:
        payload = decode_access_token(auth.credentials)
        user_id_str: str = payload.get("sub")
        tenant_id_str: str = payload.get("tenant_id")
        if not user_id_str or not tenant_id_str:
            raise InvalidCredentialsException("Invalid token payload claims")
        user_id = uuid.UUID(user_id_str)
        tenant_id = uuid.UUID(tenant_id_str)
    except Exception:
        raise InvalidCredentialsException("Could not validate credentials")

    # Fetch user with tenant and student_profile loaded
    stmt = (
        select(User)
        .where(
            User.id == user_id,
            User.tenant_id == tenant_id,
        )
        .options(
            selectinload(User.tenant),
            selectinload(User.student_profile),
        )
    )
    result = await db.execute(stmt)
    user = result.scalar_one_or_none()

    if not user:
        raise InvalidCredentialsException("User does not exist or tenant mismatch")

    if not user.is_active:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Inactive user account")

    if not user.tenant or not user.tenant.is_active:
        raise TenantNotFoundException("Institute tenant account is inactive or disabled")

    return user


def require_roles(*allowed_roles: UserRole) -> Callable:
    """
    Dependency factory to enforce role-based access control (RBAC).
    """
    async def role_checker(current_user: User = Depends(get_current_user)) -> User:
        if current_user.role not in allowed_roles:
            raise PermissionDeniedException(
                f"Role '{current_user.role.value}' does not have permission to perform this action. "
                f"Required one of: {[r.value for r in allowed_roles]}"
            )
        return current_user

    return role_checker


def check_student_self_access(
    target_student_id: uuid.UUID,
    current_user: User,
) -> None:
    """
    Guarantees that a STUDENT role user can ONLY access their own student_id.
    Raises HTTP 403 Forbidden if attempting to view or modify any other student.
    """
    if current_user.role == UserRole.STUDENT:
        if not current_user.student_profile or current_user.student_profile.id != target_student_id:
            raise StudentSelfAccessViolationException(
                "Access Forbidden: Students are strictly restricted to their own record."
            )
