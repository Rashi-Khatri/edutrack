import uuid
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.api.deps import get_current_user, get_db, require_roles
from app.models.notice import Notice
from app.models.user import User, UserRole
from app.schemas.common import MessageResponse
from app.schemas.notice import NoticeCreate, NoticeResponse

router = APIRouter(prefix="/notices", tags=["Notices"])


@router.get("", response_model=List[NoticeResponse], status_code=status.HTTP_200_OK)
async def list_notices(
    category: Optional[str] = Query(None, description="Optional category filter (Exams, Events, Academics, General)"),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> List[NoticeResponse]:
    """
    Retrieve all announcements and notices for the authenticated user's tenant,
    ordered newest first.
    Accessible to all active roles: ADMIN, TEACHER, and STUDENT.
    """
    stmt = (
        select(Notice)
        .where(Notice.tenant_id == current_user.tenant_id)
        .order_by(Notice.created_at.desc())
    )

    if category and category.strip() and category.strip().lower() != "all":
        stmt = stmt.where(Notice.category.ilike(category.strip()))

    result = await db.execute(stmt)
    notices = result.scalars().all()
    return list(notices)


@router.post("", response_model=NoticeResponse, status_code=status.HTTP_201_CREATED)
async def create_notice(
    payload: NoticeCreate,
    current_user: User = Depends(require_roles(UserRole.ADMIN, UserRole.TEACHER)),
    db: AsyncSession = Depends(get_db),
) -> NoticeResponse:
    """
    Create and publish an institutional announcement or notice.
    Restricted to ADMIN and TEACHER roles (Students receive HTTP 403 Forbidden).
    """
    author_name = current_user.full_name or ("Admin" if current_user.role == UserRole.ADMIN else "Faculty")

    notice = Notice(
        tenant_id=current_user.tenant_id,
        title=payload.title.strip(),
        content=payload.content.strip(),
        category=payload.category.strip() if payload.category else "General",
        is_important=payload.is_important,
        created_by_name=author_name,
    )
    db.add(notice)
    await db.flush()
    await db.refresh(notice)
    return notice


@router.delete("/{notice_id}", response_model=MessageResponse, status_code=status.HTTP_200_OK)
async def delete_notice(
    notice_id: uuid.UUID,
    current_user: User = Depends(require_roles(UserRole.ADMIN, UserRole.TEACHER)),
    db: AsyncSession = Depends(get_db),
) -> MessageResponse:
    """
    Delete a notice within the tenant.
    Restricted to ADMIN and TEACHER roles (Students receive HTTP 403 Forbidden).
    """
    stmt = select(Notice).where(
        Notice.id == notice_id,
        Notice.tenant_id == current_user.tenant_id,
    )
    result = await db.execute(stmt)
    notice = result.scalar_one_or_none()

    if not notice:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Notice not found or does not belong to this institute",
        )

    await db.delete(notice)
    await db.flush()
    return MessageResponse(message="Notice deleted successfully")
