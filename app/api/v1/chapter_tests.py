import uuid
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.api.deps import get_current_user, get_db, require_roles
from app.core.exceptions import ResourceNotFoundException
from app.models.academic import Class, Subject
from app.models.chapter_test import ChapterTest
from app.models.user import User, UserRole
from app.schemas.chapter_test import (
    ChapterTestCreate,
    ChapterTestResponse,
    ChapterTestUpdate,
)
from app.schemas.common import MessageResponse

router = APIRouter(prefix="/chapter-tests", tags=["Chapter Tests"])


@router.post("", response_model=ChapterTestResponse, status_code=status.HTTP_201_CREATED)
async def create_chapter_test(
    payload: ChapterTestCreate,
    current_user: User = Depends(require_roles(UserRole.TEACHER, UserRole.ADMIN)),
    db: AsyncSession = Depends(get_db),
) -> ChapterTestResponse:
    """
    Create a new chapter test for a subject.
    Allowed: TEACHER and ADMIN.
    """
    # 1. Validate class
    stmt_class = select(Class).where(
        Class.id == payload.class_id,
        Class.tenant_id == current_user.tenant_id,
    )
    if not (await db.execute(stmt_class)).scalar_one_or_none():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Class not found")

    # 2. Validate subject
    stmt_subj = select(Subject).where(
        Subject.id == payload.subject_id,
        Subject.tenant_id == current_user.tenant_id,
        Subject.class_id == payload.class_id,
    )
    if not (await db.execute(stmt_subj)).scalar_one_or_none():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Subject does not belong to the specified class or institute",
        )

    chapters_cov = payload.chapters_covered.strip() if payload.chapters_covered else None
    chap_num = payload.chapter_number
    if chap_num is None:
        if chapters_cov:
            import re
            m = re.search(r'\d+', chapters_cov)
            chap_num = int(m.group()) if m else 1
        else:
            chap_num = 1

    test = ChapterTest(
        tenant_id=current_user.tenant_id,
        class_id=payload.class_id,
        subject_id=payload.subject_id,
        created_by_teacher_id=current_user.id,
        title=payload.title.strip(),
        chapter_number=chap_num,
        chapters_covered=chapters_cov,
        max_marks=payload.max_marks,
        test_date=payload.test_date,
    )
    db.add(test)
    await db.flush()
    await db.refresh(test)
    return ChapterTestResponse.model_validate(test)


@router.get("", response_model=List[ChapterTestResponse])
async def list_chapter_tests(
    class_id: Optional[uuid.UUID] = Query(None, description="Filter by class"),
    subject_id: Optional[uuid.UUID] = Query(None, description="Filter by subject"),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> List[ChapterTestResponse]:
    """
    List chapter tests within the tenant, optionally filtered by class and subject,
    sorted chronologically by test date.
    Available to ADMIN, TEACHER, and STUDENT.
    """
    stmt = (
        select(ChapterTest)
        .where(ChapterTest.tenant_id == current_user.tenant_id)
        .order_by(ChapterTest.test_date.asc(), ChapterTest.chapter_number.asc())
    )

    if class_id:
        stmt = stmt.where(ChapterTest.class_id == class_id)
    if subject_id:
        stmt = stmt.where(ChapterTest.subject_id == subject_id)

    result = await db.execute(stmt)
    tests = result.scalars().all()
    return [ChapterTestResponse.model_validate(t) for t in tests]


@router.get("/{test_id}", response_model=ChapterTestResponse)
async def get_chapter_test(
    test_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ChapterTestResponse:
    """Get single chapter test by ID."""
    stmt = select(ChapterTest).where(
        ChapterTest.id == test_id,
        ChapterTest.tenant_id == current_user.tenant_id,
    )
    test = (await db.execute(stmt)).scalar_one_or_none()
    if not test:
        raise ResourceNotFoundException("ChapterTest", test_id)
    return ChapterTestResponse.model_validate(test)


@router.delete("/{test_id}", response_model=MessageResponse)
async def delete_chapter_test(
    test_id: uuid.UUID,
    current_user: User = Depends(require_roles(UserRole.TEACHER, UserRole.ADMIN)),
    db: AsyncSession = Depends(get_db),
) -> MessageResponse:
    """Delete a chapter test (TEACHER and ADMIN only)."""
    stmt = select(ChapterTest).where(
        ChapterTest.id == test_id,
        ChapterTest.tenant_id == current_user.tenant_id,
    )
    test = (await db.execute(stmt)).scalar_one_or_none()
    if not test:
        raise ResourceNotFoundException("ChapterTest", test_id)

    await db.delete(test)
    await db.flush()
    return MessageResponse(message="Chapter test deleted successfully")
