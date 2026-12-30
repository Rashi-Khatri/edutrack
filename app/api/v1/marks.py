import uuid
from decimal import Decimal
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload
from app.api.deps import check_student_self_access, get_current_user, get_db, require_roles
from app.core.exceptions import ResourceNotFoundException
from app.models.chapter_test import ChapterTest
from app.models.mark import Mark
from app.models.student import Student
from app.models.user import User, UserRole
from app.schemas.common import MessageResponse
from app.schemas.mark import (
    MarkBatchCreate,
    MarkResponse,
    MarkUpdate,
)

router = APIRouter(prefix="/marks", tags=["Marks & Grading"])


def enrich_mark_response(mark: Mark) -> MarkResponse:
    """Enriches MarkResponse with subject, test, chapter tags, and score percentage."""
    resp = MarkResponse.model_validate(mark)
    if mark.test:
        resp.test_title = mark.test.title
        resp.chapters_covered = mark.test.chapters_covered
        resp.chapter_number = mark.test.chapter_number
        resp.max_marks = mark.test.max_marks
        resp.test_date = mark.test.test_date
        if mark.test.max_marks and mark.test.max_marks > 0:
            resp.percentage = round((mark.marks_obtained / mark.test.max_marks) * Decimal("100.00"), 2)
        if mark.test.subject:
            resp.subject_name = mark.test.subject.name
            resp.subject_code = mark.test.subject.code
    return resp


@router.post("/batch", response_model=List[MarkResponse], status_code=status.HTTP_201_CREATED)
async def batch_record_marks(
    payload: MarkBatchCreate,
    current_user: User = Depends(require_roles(UserRole.TEACHER, UserRole.ADMIN)),
    db: AsyncSession = Depends(get_db),
) -> List[MarkResponse]:
    """
    Batch record or update marks for a chapter test.
    Allowed: TEACHER and ADMIN. Students receive HTTP 403.
    """
    # 1. Verify test exists in tenant
    stmt_test = select(ChapterTest).where(
        ChapterTest.id == payload.test_id,
        ChapterTest.tenant_id == current_user.tenant_id,
    )
    test = (await db.execute(stmt_test)).scalar_one_or_none()
    if not test:
        raise ResourceNotFoundException("ChapterTest", payload.test_id)

    recorded_marks: List[Mark] = []

    for item in payload.entries:
        if item.marks_obtained > test.max_marks:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Marks obtained ({item.marks_obtained}) exceeds maximum allowed ({test.max_marks}) for test '{test.title}'",
            )

        # Verify student exists in tenant
        stmt_student = select(Student).where(
            Student.id == item.student_id,
            Student.tenant_id == current_user.tenant_id,
        )
        if not (await db.execute(stmt_student)).scalar_one_or_none():
            continue  # or raise error; skip invalid student

        # Check existing mark for upsert
        stmt_mark = select(Mark).where(
            Mark.tenant_id == current_user.tenant_id,
            Mark.test_id == payload.test_id,
            Mark.student_id == item.student_id,
        )
        existing_mark = (await db.execute(stmt_mark)).scalar_one_or_none()

        if existing_mark:
            existing_mark.marks_obtained = item.marks_obtained
            existing_mark.remarks = item.remarks
            existing_mark.recorded_by_teacher_id = current_user.id
            recorded_marks.append(existing_mark)
        else:
            new_mark = Mark(
                tenant_id=current_user.tenant_id,
                test_id=payload.test_id,
                student_id=item.student_id,
                marks_obtained=item.marks_obtained,
                remarks=item.remarks,
                recorded_by_teacher_id=current_user.id,
            )
            db.add(new_mark)
            recorded_marks.append(new_mark)

    await db.flush()
    for m in recorded_marks:
        await db.refresh(m)

    return [MarkResponse.model_validate(m) for m in recorded_marks]


@router.put("/{mark_id}", response_model=MarkResponse)
async def update_mark(
    mark_id: uuid.UUID,
    payload: MarkUpdate,
    current_user: User = Depends(require_roles(UserRole.TEACHER, UserRole.ADMIN)),
    db: AsyncSession = Depends(get_db),
) -> MarkResponse:
    """Update a specific recorded mark (TEACHER and ADMIN only)."""
    stmt = select(Mark).where(
        Mark.id == mark_id,
        Mark.tenant_id == current_user.tenant_id,
    )
    mark = (await db.execute(stmt)).scalar_one_or_none()
    if not mark:
        raise ResourceNotFoundException("Mark", mark_id)

    if payload.marks_obtained is not None:
        mark.marks_obtained = payload.marks_obtained
    if payload.remarks is not None:
        mark.remarks = payload.remarks
    mark.recorded_by_teacher_id = current_user.id

    await db.flush()
    await db.refresh(mark)
    return MarkResponse.model_validate(mark)


@router.get("/student/{student_id}", response_model=List[MarkResponse])
async def get_student_marks(
    student_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> List[MarkResponse]:
    """
    Get marks for a specific student with enriched test and subject details.
    - ADMIN and TEACHER: Allowed.
    - STUDENT: Allowed ONLY for their own student_id. Blocked with HTTP 403 for others.
    """
    check_student_self_access(student_id, current_user)

    stmt = (
        select(Mark)
        .where(
            Mark.tenant_id == current_user.tenant_id,
            Mark.student_id == student_id,
        )
        .options(
            selectinload(Mark.test).selectinload(ChapterTest.subject)
        )
        .order_by(Mark.created_at.desc())
    )
    result = await db.execute(stmt)
    marks = result.scalars().all()
    return [enrich_mark_response(m) for m in marks]


@router.get("/my-marks", response_model=List[MarkResponse])
async def get_my_marks(
    current_user: User = Depends(require_roles(UserRole.STUDENT)),
    db: AsyncSession = Depends(get_db),
) -> List[MarkResponse]:
    """Convenience endpoint for logged-in students to fetch all their own scored tests with enriched details."""
    if not current_user.student_profile:
        raise ResourceNotFoundException("Student profile not found for current user")

    stmt = (
        select(Mark)
        .where(
            Mark.tenant_id == current_user.tenant_id,
            Mark.student_id == current_user.student_profile.id,
        )
        .options(
            selectinload(Mark.test).selectinload(ChapterTest.subject)
        )
        .order_by(Mark.created_at.desc())
    )
    result = await db.execute(stmt)
    marks = result.scalars().all()
    return [enrich_mark_response(m) for m in marks]


@router.get("", response_model=List[MarkResponse])
async def list_marks(
    student_id: Optional[uuid.UUID] = Query(None, description="Optional filter by student"),
    test_id: Optional[uuid.UUID] = Query(None, description="Optional filter by test"),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> List[MarkResponse]:
    """
    Flexible marks listing endpoint with enriched test and subject details.
    - STUDENT: strictly restricted to their own marks.
    - ADMIN/TEACHER: can filter by student_id or test_id across tenant.
    """
    stmt = (
        select(Mark)
        .where(Mark.tenant_id == current_user.tenant_id)
        .options(
            selectinload(Mark.test).selectinload(ChapterTest.subject)
        )
        .order_by(Mark.created_at.desc())
    )

    if current_user.role == UserRole.STUDENT:
        if not current_user.student_profile:
            return []
        stmt = stmt.where(Mark.student_id == current_user.student_profile.id)
    else:
        if student_id:
            stmt = stmt.where(Mark.student_id == student_id)
        if test_id:
            stmt = stmt.where(Mark.test_id == test_id)

    result = await db.execute(stmt)
    marks = result.scalars().all()
    return [enrich_mark_response(m) for m in marks]
