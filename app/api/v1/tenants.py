from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.api.deps import get_current_user, get_db, require_roles
from app.core.security import hash_password
from app.models.tenant import Tenant
from app.models.user import User, UserRole
from app.schemas.tenant import TenantCreate, TenantResponse, TenantUpdate
from app.schemas.user import UserCreate

router = APIRouter(prefix="/tenants", tags=["Tenants & White-Label Settings"])


DEFAULT_TENANT_ADDRESS = "102 Knowledge Park, Ring Road, Surat, Gujarat - 395007"


@router.get("/current", response_model=TenantResponse)
async def get_current_tenant_info(
    current_user: User = Depends(get_current_user),
) -> TenantResponse:
    """View current institute branding and tenant metadata."""
    tenant = current_user.tenant
    if not tenant.address:
        tenant.address = DEFAULT_TENANT_ADDRESS
    return TenantResponse.model_validate(tenant)


@router.patch("/current", response_model=TenantResponse)
async def update_tenant_branding(
    payload: TenantUpdate,
    current_user: User = Depends(require_roles(UserRole.ADMIN)),
    db: AsyncSession = Depends(get_db),
) -> TenantResponse:
    """
    Update institute name and logo_url.
    Strictly restricted to ADMIN role. Teachers and Students are blocked with HTTP 403.
    """
    tenant = current_user.tenant

    if payload.institute_name is not None:
        tenant.institute_name = payload.institute_name.strip()
    if payload.logo_url is not None:
        tenant.logo_url = payload.logo_url.strip()
    if payload.address is not None:
        tenant.address = payload.address.strip()
    if payload.is_active is not None:
        tenant.is_active = payload.is_active

    await db.flush()
    await db.refresh(tenant)
    return TenantResponse.model_validate(tenant)


@router.post("/onboard", response_model=TenantResponse, status_code=status.HTTP_201_CREATED)
async def onboard_new_institute(
    tenant_in: TenantCreate,
    admin_in: UserCreate,
    db: AsyncSession = Depends(get_db),
) -> TenantResponse:
    """
    Provisions a new institute tenant alongside its primary Administrator account.
    """
    # Check subdomain uniqueness
    stmt = select(Tenant).where(Tenant.subdomain == tenant_in.subdomain.lower().strip())
    existing = (await db.execute(stmt)).scalar_one_or_none()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Subdomain '{tenant_in.subdomain}' is already taken",
        )

    # 1. Create Tenant
    tenant = Tenant(
        institute_name=tenant_in.institute_name.strip(),
        subdomain=tenant_in.subdomain.lower().strip(),
        logo_url=tenant_in.logo_url.strip() if tenant_in.logo_url else None,
        address=tenant_in.address.strip() if tenant_in.address else None,
    )
    db.add(tenant)
    await db.flush()

    # 2. Create Admin User
    admin_user = User(
        tenant_id=tenant.id,
        email=admin_in.email.lower().strip(),
        hashed_password=hash_password(admin_in.password),
        full_name=admin_in.full_name.strip(),
        role=UserRole.ADMIN,
    )
    db.add(admin_user)
    await db.flush()
    await db.refresh(tenant)

    return TenantResponse.model_validate(tenant)
