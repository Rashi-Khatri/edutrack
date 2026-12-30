import re
import uuid
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from app.api.deps import get_current_user, get_db, require_roles
from app.models.academic import Class, Subject
from app.models.chapter_test import ChapterTest
from app.models.user import User, UserRole
from app.schemas.academic import (
    ClassCreate,
    ClassResponse,
    ClassUpdate,
    SubjectCreate,
    SubjectResponse,
    SubjectUpdate,
)
from app.schemas.common import MessageResponse

router = APIRouter(prefix="", tags=["Academics (Classes & Subjects)"])


# -------------------- CLASSES --------------------

@router.post("/classes", response_model=ClassResponse, status_code=status.HTTP_201_CREATED)
async def create_class(
    payload: ClassCreate,
    current_user: User = Depends(require_roles(UserRole.ADMIN)),
    db: AsyncSession = Depends(get_db),
) -> ClassResponse:
    """
    Create a new class/section (ADMIN only).
    """
    stmt = select(Class).where(
        Class.tenant_id == current_user.tenant_id,
        Class.name == payload.name.strip(),
        Class.section == payload.section.strip(),
        Class.academic_year == payload.academic_year.strip(),
    )
    existing = (await db.execute(stmt)).scalar_one_or_none()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Class '{payload.name} - {payload.section} ({payload.academic_year})' already exists",
        )

    new_class = Class(
        tenant_id=current_user.tenant_id,
        name=payload.name.strip(),
        section=payload.section.strip(),
        academic_year=payload.academic_year.strip(),
    )
    db.add(new_class)
    await db.flush()
    await db.refresh(new_class)
    return ClassResponse.model_validate(new_class)


@router.get("/classes", response_model=List[ClassResponse])
async def list_classes(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> List[ClassResponse]:
    """
    List all classes in the current tenant.
    Accessible to all authenticated tenant users (ADMIN, TEACHER, STUDENT).
    """
    stmt = (
        select(Class)
        .where(Class.tenant_id == current_user.tenant_id)
        .order_by(Class.name, Class.section)
    )
    result = await db.execute(stmt)
    classes = result.scalars().all()
    return [ClassResponse.model_validate(c) for c in classes]


@router.delete("/classes/{class_id}", response_model=MessageResponse)
async def delete_class(
    class_id: uuid.UUID,
    current_user: User = Depends(require_roles(UserRole.ADMIN)),
    db: AsyncSession = Depends(get_db),
) -> MessageResponse:
    """Delete a class (ADMIN only)."""
    stmt = select(Class).where(
        Class.id == class_id,
        Class.tenant_id == current_user.tenant_id,
    )
    class_obj = (await db.execute(stmt)).scalar_one_or_none()
    if not class_obj:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Class not found")

    await db.delete(class_obj)
    await db.flush()
    return MessageResponse(message=f"Class '{class_obj.name}-{class_obj.section}' deleted")


# -------------------- SUBJECTS --------------------

@router.post("/subjects", response_model=SubjectResponse, status_code=status.HTTP_201_CREATED)
async def create_subject(
    payload: SubjectCreate,
    current_user: User = Depends(require_roles(UserRole.ADMIN, UserRole.TEACHER)),
    db: AsyncSession = Depends(get_db),
) -> SubjectResponse:
    """
    Create a subject associated with a specific class (ADMIN and TEACHER).
    """
    # Verify class exists in this tenant
    stmt_class = select(Class).where(
        Class.id == payload.class_id,
        Class.tenant_id == current_user.tenant_id,
    )
    class_obj = (await db.execute(stmt_class)).scalar_one_or_none()
    if not class_obj:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Specified class does not exist")

    # Determine or auto-generate unique code within this class
    if payload.code and payload.code.strip():
        code_val = payload.code.strip().upper()
        # Check code uniqueness within this class
        stmt_subj = select(Subject).where(
            Subject.tenant_id == current_user.tenant_id,
            Subject.class_id == payload.class_id,
            Subject.code == code_val,
        )
        existing = (await db.execute(stmt_subj)).scalar_one_or_none()
        if existing:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Subject with code '{code_val}' already exists for this class",
            )
    else:
        # Auto-generate unique code: first 4 alphanumeric uppercase chars of name + counter (e.g., MATH-101)
        raw_prefix = re.sub(r"[^A-Za-z0-9]", "", payload.name).upper()[:4]
        clean_prefix = raw_prefix if len(raw_prefix) >= 2 else "SUBJ"

        # Query existing codes for this class in this tenant
        stmt_codes = select(Subject.code).where(
            Subject.tenant_id == current_user.tenant_id,
            Subject.class_id == payload.class_id,
        )
        existing_codes = set((await db.execute(stmt_codes)).scalars().all())

        counter = 101
        candidate = f"{clean_prefix}-{counter}"
        while candidate in existing_codes:
            counter += 1
            candidate = f"{clean_prefix}-{counter}"
        code_val = candidate

    subject = Subject(
        tenant_id=current_user.tenant_id,
        class_id=payload.class_id,
        name=payload.name.strip(),
        code=code_val,
    )
    db.add(subject)
    await db.flush()
    await db.refresh(subject)
    resp = SubjectResponse.model_validate(subject)
    resp.tests_count = 0
    return resp


@router.get("/subjects", response_model=List[SubjectResponse])
async def list_subjects(
    class_id: Optional[uuid.UUID] = Query(None, description="Filter by class"),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> List[SubjectResponse]:
    """
    List subjects in the tenant, optionally filtered by class_id, with tests count.
    """
    stmt = (
        select(Subject, func.count(ChapterTest.id).label("tests_count"))
        .outerjoin(ChapterTest, ChapterTest.subject_id == Subject.id)
        .where(Subject.tenant_id == current_user.tenant_id)
    )
    if class_id:
        stmt = stmt.where(Subject.class_id == class_id)
    stmt = stmt.group_by(Subject.id).order_by(Subject.name)

    result = await db.execute(stmt)
    rows = result.all()
    response_items: List[SubjectResponse] = []
    for subject, count in rows:
        item = SubjectResponse.model_validate(subject)
        item.tests_count = count
        response_items.append(item)
    return response_items
