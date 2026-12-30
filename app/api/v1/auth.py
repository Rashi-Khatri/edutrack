from typing import Optional
from fastapi import APIRouter, Depends, Header, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload
from app.api.deps import get_current_user, get_db
from app.core.exceptions import InvalidCredentialsException, TenantNotFoundException
from app.core.security import create_access_token, verify_password
from app.models.tenant import Tenant
from app.models.user import User, UserRole
from app.schemas.auth import InstituteBranding, LoginRequest, TokenResponse, UserMeResponse

router = APIRouter(prefix="/auth", tags=["Authentication & White-Label"])


@router.post("/login", response_model=TokenResponse)
async def login(
    payload: LoginRequest,
    x_tenant_subdomain: Optional[str] = Header(None, alias="X-Tenant-Subdomain"),
    db: AsyncSession = Depends(get_db),
) -> TokenResponse:
    """
    Authenticate a user within an institute tenant.
    Returns JWT access token alongside user role, institute branding (name, logo), and student_id.
    """
    subdomain = (payload.subdomain or x_tenant_subdomain or "").strip().lower()
    if not subdomain:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Subdomain or institute code is required",
        )

    # 1. Resolve Tenant
    stmt_tenant = select(Tenant).where(Tenant.subdomain == subdomain, Tenant.is_active == True)
    res_tenant = await db.execute(stmt_tenant)
    tenant = res_tenant.scalar_one_or_none()
    if not tenant:
        raise TenantNotFoundException(f"Institute with subdomain '{subdomain}' does not exist or is inactive")

    # 2. Find User in this tenant
    stmt_user = (
        select(User)
        .where(
            User.tenant_id == tenant.id,
            User.email == payload.email.lower().strip(),
            User.is_active == True,
        )
        .options(selectinload(User.student_profile))
    )
    res_user = await db.execute(stmt_user)
    user = res_user.scalar_one_or_none()

    if not user or not verify_password(payload.password, user.hashed_password):
        raise InvalidCredentialsException("Invalid email or password")

    # 3. Build Token Claims
    student_id = user.student_profile.id if user.student_profile else None
    token = create_access_token(
        user_id=user.id,
        tenant_id=tenant.id,
        role=user.role.value,
        student_id=student_id,
    )

    DEFAULT_ADDRESS = "102 Knowledge Park, Ring Road, Surat, Gujarat - 395007"
    tenant_address = tenant.address or DEFAULT_ADDRESS

    branding = InstituteBranding(
        id=tenant.id,
        institute_name=tenant.institute_name,
        logo_url=tenant.logo_url,
        subdomain=tenant.subdomain,
        address=tenant_address,
    )

    user_me = UserMeResponse(
        id=user.id,
        email=user.email,
        full_name=user.full_name,
        role=user.role,
        student_id=student_id,
        institute=branding,
        institute_name=tenant.institute_name,
        logo_url=tenant.logo_url,
        address=tenant_address,
    )

    return TokenResponse(
        access_token=token,
        token_type="bearer",
        user=user_me,
    )


@router.get("/me", response_model=UserMeResponse)
async def get_me(
    current_user: User = Depends(get_current_user),
) -> UserMeResponse:
    """
    Returns the authenticated user's profile, role, student_id, and institute branding.
    """
    tenant = current_user.tenant
    student_id = current_user.student_profile.id if current_user.student_profile else None
    DEFAULT_ADDRESS = "102 Knowledge Park, Ring Road, Surat, Gujarat - 395007"
    tenant_address = tenant.address or DEFAULT_ADDRESS

    branding = InstituteBranding(
        id=tenant.id,
        institute_name=tenant.institute_name,
        logo_url=tenant.logo_url,
        subdomain=tenant.subdomain,
        address=tenant_address,
    )

    return UserMeResponse(
        id=current_user.id,
        email=current_user.email,
        full_name=current_user.full_name,
        role=current_user.role,
        student_id=student_id,
        institute=branding,
        institute_name=tenant.institute_name,
        logo_url=tenant.logo_url,
        address=tenant_address,
    )
