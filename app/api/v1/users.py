import uuid
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from app.api.deps import get_db, require_roles
from app.core.security import hash_password
from app.models.user import User, UserRole
from app.schemas.common import MessageResponse
from app.schemas.user import TeacherCreate, UserCreate, UserResponse, UserUpdate

router = APIRouter(prefix="/users", tags=["User Management (Admin Only)"])


@router.get("/teachers", response_model=List[UserResponse])
async def list_teachers(
    search: Optional[str] = Query(None, description="Search by teacher name, email, or contact"),
    is_active: Optional[bool] = Query(None, description="Filter by active status"),
    current_user: User = Depends(require_roles(UserRole.ADMIN)),
    db: AsyncSession = Depends(get_db),
) -> List[UserResponse]:
    """
    List all teachers within the current institute tenant.
    Only ADMIN can view staff list.
    """
    stmt = (
        select(User)
        .where(
            User.tenant_id == current_user.tenant_id,
            User.role == UserRole.TEACHER,
        )
    )
    if is_active is not None:
        stmt = stmt.where(User.is_active == is_active)

    if search and search.strip():
        s = f"%{search.strip()}%"
        stmt = stmt.where(
            or_(
                User.full_name.ilike(s),
                User.email.ilike(s),
                User.contact_number.ilike(s),
            )
        )

    stmt = stmt.order_by(User.full_name)
    result = await db.execute(stmt)
    teachers = result.scalars().all()
    return [UserResponse.model_validate(t) for t in teachers]


@router.post("/teachers", response_model=UserResponse, status_code=status.HTTP_201_CREATED)
async def create_teacher(
    payload: TeacherCreate,
    current_user: User = Depends(require_roles(UserRole.ADMIN)),
    db: AsyncSession = Depends(get_db),
) -> UserResponse:
    """
    Create a new Teacher account within the tenant.
    Restricted to ADMIN only.
    """
    # Check if email is already registered in this tenant
    stmt = select(User).where(
        User.tenant_id == current_user.tenant_id,
        User.email == payload.email.lower().strip(),
    )
    existing = (await db.execute(stmt)).scalar_one_or_none()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"User with email '{payload.email}' already exists in this institute",
        )

    teacher = User(
        tenant_id=current_user.tenant_id,
        email=payload.email.lower().strip(),
        hashed_password=hash_password(payload.password),
        full_name=payload.full_name.strip(),
        role=UserRole.TEACHER,
        contact_number=payload.contact_number.strip() if payload.contact_number else None,
        residential_address=payload.residential_address.strip() if payload.residential_address else None,
    )
    db.add(teacher)
    await db.flush()
    await db.refresh(teacher)
    return UserResponse.model_validate(teacher)


@router.patch("/teachers/{teacher_id}", response_model=UserResponse)
async def update_teacher(
    teacher_id: uuid.UUID,
    payload: UserUpdate,
    current_user: User = Depends(require_roles(UserRole.ADMIN)),
    db: AsyncSession = Depends(get_db),
) -> UserResponse:
    """
    Update teacher details (full_name, email, contact_number, residential_address, is_active).
    Restricted to ADMIN only.
    """
    stmt = select(User).where(
        User.id == teacher_id,
        User.tenant_id == current_user.tenant_id,
        User.role == UserRole.TEACHER,
    )
    teacher = (await db.execute(stmt)).scalar_one_or_none()
    if not teacher:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Teacher not found")

    if payload.email is not None and payload.email.lower().strip() != teacher.email:
        chk_stmt = select(User).where(
            User.tenant_id == current_user.tenant_id,
            User.email == payload.email.lower().strip(),
            User.id != teacher.id,
        )
        if (await db.execute(chk_stmt)).scalar_one_or_none():
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"User with email '{payload.email}' already exists in this institute",
            )
        teacher.email = payload.email.lower().strip()

    if payload.full_name is not None:
        teacher.full_name = payload.full_name.strip()
    if payload.contact_number is not None:
        teacher.contact_number = payload.contact_number.strip() if payload.contact_number else None
    if payload.residential_address is not None:
        teacher.residential_address = payload.residential_address.strip() if payload.residential_address else None
    if payload.is_active is not None:
        teacher.is_active = payload.is_active
    if payload.password is not None and payload.password.strip():
        teacher.hashed_password = hash_password(payload.password)

    await db.flush()
    await db.refresh(teacher)
    return UserResponse.model_validate(teacher)


@router.patch("/{user_id}", response_model=UserResponse)
async def update_user(
    user_id: uuid.UUID,
    payload: UserUpdate,
    current_user: User = Depends(require_roles(UserRole.ADMIN)),
    db: AsyncSession = Depends(get_db),
) -> UserResponse:
    """
    Update user account details (ADMIN only).
    """
    stmt = select(User).where(
        User.id == user_id,
        User.tenant_id == current_user.tenant_id,
    )
    user = (await db.execute(stmt)).scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")

    if payload.email is not None and payload.email.lower().strip() != user.email:
        chk_stmt = select(User).where(
            User.tenant_id == current_user.tenant_id,
            User.email == payload.email.lower().strip(),
            User.id != user.id,
        )
        if (await db.execute(chk_stmt)).scalar_one_or_none():
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"User with email '{payload.email}' already exists in this institute",
            )
        user.email = payload.email.lower().strip()

    if payload.full_name is not None:
        user.full_name = payload.full_name.strip()
    if payload.contact_number is not None:
        user.contact_number = payload.contact_number.strip() if payload.contact_number else None
    if payload.residential_address is not None:
        user.residential_address = payload.residential_address.strip() if payload.residential_address else None
    if payload.is_active is not None:
        user.is_active = payload.is_active
    if payload.password is not None and payload.password.strip():
        user.hashed_password = hash_password(payload.password)

    await db.flush()
    await db.refresh(user)
    return UserResponse.model_validate(user)


@router.delete("/{user_id}", response_model=MessageResponse)
async def delete_user(
    user_id: uuid.UUID,
    current_user: User = Depends(require_roles(UserRole.ADMIN)),
    db: AsyncSession = Depends(get_db),
) -> MessageResponse:
    """
    Delete a user account within the tenant.
    Admins cannot delete their own active account.
    """
    if user_id == current_user.id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot delete your own active administrator account",
        )

    stmt = select(User).where(
        User.id == user_id,
        User.tenant_id == current_user.tenant_id,
    )
    user = (await db.execute(stmt)).scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")

    await db.delete(user)
    await db.flush()
    return MessageResponse(message=f"User '{user.email}' deleted successfully")
