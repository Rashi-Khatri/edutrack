import math
import re
import uuid
from datetime import datetime
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload
from app.api.deps import check_student_self_access, get_current_user, get_db, require_roles
from app.core.exceptions import PermissionDeniedException, ResourceNotFoundException
from app.core.security import hash_password
from app.models.academic import Class, Subject
from app.models.chapter_test import ChapterTest
from app.models.mark import Mark
from app.models.student import Student
from app.models.tenant import Tenant
from app.models.user import User, UserRole
from app.schemas.common import MessageResponse, PaginatedResponse
from app.schemas.mark import MarkResponse, StudentTrendsResponse
from app.schemas.student import (
    StudentCreate,
    StudentResponse,
    StudentUpdate,
)
from app.services.student_service import StudentAnalyticsService

router = APIRouter(prefix="/students", tags=["Student Management & Self-Access"])


@router.get("", response_model=PaginatedResponse[StudentResponse])
async def list_students(
    page: int = Query(1, ge=1, description="Page number"),
    page_size: int = Query(20, ge=1, le=100, description="Page size (max 100)"),
    class_id: Optional[uuid.UUID] = Query(None, description="Filter by class"),
    gender: Optional[str] = Query(None, description="Filter by gender (Male / Female)"),
    status: Optional[str] = Query(None, description="Filter by status (Active / Withdrawn / Inactive / All)"),
    search: Optional[str] = Query(None, description="Search by name, roll number, admission number"),
    current_user: User = Depends(require_roles(UserRole.ADMIN, UserRole.TEACHER)),
    db: AsyncSession = Depends(get_db),
) -> PaginatedResponse[StudentResponse]:
    """
    List students with high-performance pagination and filtering.
    Allowed: ADMIN, TEACHER.
    STUDENT: Strictly blocked (HTTP 403).
    """
    # Base query utilizing composite index (tenant_id, class_id)
    base_query = select(Student).where(Student.tenant_id == current_user.tenant_id)

    if class_id:
        base_query = base_query.where(Student.class_id == class_id)

    if gender and gender.strip():
        base_query = base_query.where(func.lower(Student.gender) == gender.strip().lower())

    if status and status.strip() and status.strip().lower() != "all":
        st_clean = status.strip().lower()
        if st_clean == "active":
            base_query = base_query.where(Student.status == "Active")
        elif st_clean == "withdrawn":
            base_query = base_query.where(Student.status == "Withdrawn")
        elif st_clean == "inactive":
            base_query = base_query.where(Student.status == "Inactive")
        elif st_clean in ("withdrawn_inactive", "withdrawn/inactive", "withdrawn / inactive"):
            base_query = base_query.where(Student.status.in_(["Withdrawn", "Inactive"]))
        else:
            base_query = base_query.where(func.lower(Student.status) == st_clean)

    if search:
        s = f"%{search.strip()}%"
        base_query = base_query.join(Student.user).where(
            or_(
                Student.roll_number.ilike(s),
                Student.admission_number.ilike(s),
                User.full_name.ilike(s),
                User.email.ilike(s),
            )
        )

    # Count total
    count_stmt = select(func.count()).select_from(base_query.subquery())
    total = (await db.execute(count_stmt)).scalar() or 0

    # Paginated slice with eager loading
    offset = (page - 1) * page_size
    query = (
        base_query.options(
            selectinload(Student.user),
            selectinload(Student.class_),
        )
        .order_by(Student.roll_number)
        .offset(offset)
        .limit(page_size)
    )

    result = await db.execute(query)
    students = result.scalars().all()
    pages = math.ceil(total / page_size) if total > 0 else 0

    return PaginatedResponse(
        items=[StudentResponse.model_validate(s) for s in students],
        total=total,
        page=page,
        page_size=page_size,
        pages=pages,
    )


async def resolve_or_create_class(
    db: AsyncSession,
    tenant_id: uuid.UUID,
    class_id: Optional[uuid.UUID] = None,
    class_name: Optional[str] = None,
    section: Optional[str] = None,
    session: Optional[str] = None,
    academic_year: Optional[str] = None,
) -> Optional[Class]:
    """
    Resolve existing Class by (name, section, session) or class_id.
    Auto-creates the class (and copies prior subjects if available) if (name, section, session) is provided but not found.
    """
    target_session = (session or academic_year or "2026-2027").strip()

    # 1. If class_name and section are explicitly provided, lookup or auto-create by (name, section, session)
    if class_name and section:
        name_clean = class_name.strip()
        sec_clean = section.strip()
        if sec_clean.lower().startswith("section "):
            sec_clean = sec_clean[8:].strip()

        stmt = select(Class).where(
            Class.tenant_id == tenant_id,
            func.lower(Class.name) == name_clean.lower(),
            func.lower(Class.section) == sec_clean.lower(),
            Class.academic_year == target_session,
        )
        matched = (await db.execute(stmt)).scalar_one_or_none()
        if matched:
            return matched

        # Auto-create class record for this tenant
        new_class = Class(
            tenant_id=tenant_id,
            name=name_clean,
            section=sec_clean,
            academic_year=target_session,
        )
        db.add(new_class)
        await db.flush()
        await db.refresh(new_class)

        # Clone subjects from earlier session of this grade if any exist
        prior_subjects_stmt = (
            select(Subject)
            .join(Class, Class.id == Subject.class_id)
            .where(
                Class.tenant_id == tenant_id,
                func.lower(Class.name) == name_clean.lower(),
            )
        )
        prior_subjects = (await db.execute(prior_subjects_stmt)).scalars().all()
        if prior_subjects:
            seen_codes = set()
            for s in prior_subjects:
                if s.code not in seen_codes:
                    seen_codes.add(s.code)
                    db.add(Subject(
                        tenant_id=tenant_id,
                        class_id=new_class.id,
                        name=s.name,
                        code=s.code,
                    ))
            await db.flush()

        return new_class

    # 2. If class_id is provided
    if class_id:
        stmt_class = select(Class).where(
            Class.id == class_id,
            Class.tenant_id == tenant_id,
        )
        existing = (await db.execute(stmt_class)).scalar_one_or_none()
        if not existing:
            return None

        # Check if session differs and was explicitly provided
        if target_session and (session or academic_year) and existing.academic_year != target_session:
            stmt_sess = select(Class).where(
                Class.tenant_id == tenant_id,
                func.lower(Class.name) == existing.name.lower(),
                func.lower(Class.section) == existing.section.lower(),
                Class.academic_year == target_session,
            )
            sess_matched = (await db.execute(stmt_sess)).scalar_one_or_none()
            if sess_matched:
                return sess_matched

            # Auto-create for requested session
            new_class = Class(
                tenant_id=tenant_id,
                name=existing.name,
                section=existing.section,
                academic_year=target_session,
            )
            db.add(new_class)
            await db.flush()
            await db.refresh(new_class)

            # Clone subjects
            prior_subjects_stmt = select(Subject).where(Subject.class_id == existing.id)
            prior_subjects = (await db.execute(prior_subjects_stmt)).scalars().all()
            for s in prior_subjects:
                db.add(Subject(
                    tenant_id=tenant_id,
                    class_id=new_class.id,
                    name=s.name,
                    code=s.code,
                ))
            await db.flush()
            return new_class

        return existing

    return None


@router.post("", response_model=StudentResponse, status_code=status.HTTP_201_CREATED)
async def create_student(
    payload: StudentCreate,
    current_user: User = Depends(require_roles(UserRole.ADMIN)),
    db: AsyncSession = Depends(get_db),
) -> StudentResponse:
    """
    Register a new student and provision their login credentials.
    Allowed: ADMIN only.
    """
    # 1. Resolve or auto-create class in tenant
    class_obj = await resolve_or_create_class(
        db=db,
        tenant_id=current_user.tenant_id,
        class_id=payload.class_id,
        class_name=payload.class_name,
        section=payload.section,
        session=payload.session,
        academic_year=payload.academic_year,
    )
    if not class_obj:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Specified class does not exist or invalid class details",
        )

    # 2. Check email uniqueness in tenant
    stmt_email = select(User).where(
        User.tenant_id == current_user.tenant_id,
        User.email == payload.email.lower().strip(),
    )
    if (await db.execute(stmt_email)).scalar_one_or_none():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Email '{payload.email}' already exists in this institute",
        )

    # 3. Check admission number uniqueness in tenant
    stmt_adm = select(Student).where(
        Student.tenant_id == current_user.tenant_id,
        Student.admission_number == payload.admission_number.strip(),
    )
    if (await db.execute(stmt_adm)).scalar_one_or_none():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Admission number '{payload.admission_number}' is already registered",
        )

    # 4. Check roll number uniqueness in class
    stmt_roll = select(Student).where(
        Student.tenant_id == current_user.tenant_id,
        Student.class_id == class_obj.id,
        Student.roll_number == payload.roll_number.strip(),
    )
    if (await db.execute(stmt_roll)).scalar_one_or_none():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Roll number '{payload.roll_number}' already exists in this class",
        )

    # 5. Create User account
    user = User(
        tenant_id=current_user.tenant_id,
        email=payload.email.lower().strip(),
        hashed_password=hash_password(payload.password),
        full_name=payload.full_name.strip(),
        role=UserRole.STUDENT,
    )
    db.add(user)
    await db.flush()

    # 6. Create Student profile
    adm_date = payload.admission_date or payload.enrollment_date
    student = Student(
        tenant_id=current_user.tenant_id,
        user_id=user.id,
        class_id=class_obj.id,
        admission_number=payload.admission_number.strip(),
        roll_number=payload.roll_number.strip(),
        admission_date=adm_date,
        date_of_birth=payload.date_of_birth,
        gender=payload.gender,
        father_name=payload.father_name,
        father_contact=payload.father_contact,
        mother_name=payload.mother_name,
        mother_contact=payload.mother_contact,
        address=payload.address,
        enrollment_date=adm_date,
    )
    db.add(student)
    await db.flush()

    # Load relationships for clean schema response
    stmt_full = (
        select(Student)
        .where(Student.id == student.id)
        .options(selectinload(Student.user), selectinload(Student.class_))
    )
    student_loaded = (await db.execute(stmt_full)).scalar_one()
    return StudentResponse.model_validate(student_loaded)


@router.get("/me", response_model=StudentResponse)
async def get_my_student_profile(
    current_user: User = Depends(require_roles(UserRole.STUDENT)),
    db: AsyncSession = Depends(get_db),
) -> StudentResponse:
    """
    Retrieve logged-in student's own profile.
    Only accessible to STUDENT role.
    """
    if not current_user.student_profile:
        raise ResourceNotFoundException("Student profile not found for current user")

    stmt = (
        select(Student)
        .where(Student.id == current_user.student_profile.id)
        .options(selectinload(Student.user), selectinload(Student.class_))
    )
    student = (await db.execute(stmt)).scalar_one_or_none()
    return StudentResponse.model_validate(student)


@router.get("/me/marks", response_model=list[MarkResponse])
async def get_my_marks_student_alias(
    current_user: User = Depends(require_roles(UserRole.STUDENT)),
    db: AsyncSession = Depends(get_db),
) -> list[MarkResponse]:
    """Alias for student to fetch their own scored tests with enriched details."""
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
    from app.api.v1.marks import enrich_mark_response
    return [enrich_mark_response(m) for m in marks]


@router.get("/stats")
async def get_student_stats(
    current_user: User = Depends(require_roles(UserRole.ADMIN, UserRole.TEACHER)),
    db: AsyncSession = Depends(get_db),
):
    """
    Returns active students count and gender breakdown (boys, girls) for the current tenant.
    """
    stmt = (
        select(Student.gender, func.count(Student.id))
        .where(
            Student.tenant_id == current_user.tenant_id,
            Student.status == "Active",
        )
        .group_by(Student.gender)
    )
    result = await db.execute(stmt)
    rows = result.all()

    total = 0
    male_count = 0
    female_count = 0

    for gender_val, count in rows:
        total += count
        g_lower = (gender_val or "").strip().lower()
        if g_lower in ["male", "boy", "m"]:
            male_count += count
        elif g_lower in ["female", "girl", "f"]:
            female_count += count
        else:
            male_count += count

    male_pct = round((male_count / total * 100), 1) if total > 0 else 0.0
    female_pct = round((female_count / total * 100), 1) if total > 0 else 0.0

    # Total across all statuses
    total_all_stmt = select(func.count(Student.id)).where(Student.tenant_id == current_user.tenant_id)
    total_all = (await db.execute(total_all_stmt)).scalar() or 0

    withdrawn_stmt = select(func.count(Student.id)).where(
        Student.tenant_id == current_user.tenant_id,
        Student.status == "Withdrawn",
    )
    total_withdrawn = (await db.execute(withdrawn_stmt)).scalar() or 0

    # Active teachers count for this tenant
    teachers_stmt = select(func.count(User.id)).where(
        User.tenant_id == current_user.tenant_id,
        User.role == UserRole.TEACHER,
        User.is_active == True,
    )
    active_teachers = (await db.execute(teachers_stmt)).scalar() or 0

    # Live average attendance rate for active students in this tenant
    from app.models.attendance import Attendance, AttendanceStatus
    att_stmt = (
        select(Attendance.status, func.count(Attendance.id))
        .join(Student, Student.id == Attendance.student_id)
        .where(
            Attendance.tenant_id == current_user.tenant_id,
            Student.status == "Active",
        )
        .group_by(Attendance.status)
    )
    att_rows = (await db.execute(att_stmt)).all()
    all_present = sum(c for st, c in att_rows if st in (AttendanceStatus.PRESENT, AttendanceStatus.LATE))
    all_absent = sum(c for st, c in att_rows if st in (AttendanceStatus.ABSENT, AttendanceStatus.EXCUSED))
    all_total = all_present + all_absent
    average_attendance = round((all_present / all_total * 100), 1) if all_total > 0 else 0.0

    return {
        "active_students": total,
        "total": total,  # Active students count
        "total_all": total_all,
        "total_withdrawn": total_withdrawn,
        "boys_count": male_count,
        "girls_count": female_count,
        "boys": male_count,
        "girls": female_count,
        "boys_percentage": male_pct,
        "girls_percentage": female_pct,
        "active_teachers": active_teachers,
        "teachers_count": active_teachers,
        "average_attendance": average_attendance,
        "attendance_rate": f"{average_attendance}%",
    }


@router.get("/next-admission-number")
async def get_next_admission_number(
    current_user: User = Depends(require_roles(UserRole.ADMIN, UserRole.TEACHER)),
    db: AsyncSession = Depends(get_db),
):
    """
    Auto-computes the next sequential admission number for the current institute (tenant).
    Inspects all students (both Active and Withdrawn) to find the highest trailing numeric suffix.
    If no students exist, generates a default using the institute code and current year.
    """
    stmt = select(Student.admission_number).where(Student.tenant_id == current_user.tenant_id)
    result = await db.execute(stmt)
    admission_numbers = [r[0] for r in result.all() if r[0]]

    highest_num = -1
    best_prefix = None
    best_digit_len = 3

    for adm in admission_numbers:
        match = re.search(r"^(.*?)(\d+)$", adm.strip())
        if match:
            prefix = match.group(1)
            digits_str = match.group(2)
            num = int(digits_str)
            if num > highest_num:
                highest_num = num
                best_prefix = prefix
                best_digit_len = len(digits_str)

    if highest_num >= 0 and best_prefix is not None:
        next_num = highest_num + 1
        padded_digits = str(next_num).zfill(best_digit_len)
        next_admission_number = f"{best_prefix}{padded_digits}"
    else:
        # Default when 0 students or no numeric suffix found
        stmt_tenant = select(Tenant.subdomain).where(Tenant.id == current_user.tenant_id)
        subdomain = (await db.execute(stmt_tenant)).scalar() or "inst"
        current_year = datetime.now().year
        next_admission_number = f"{subdomain.upper()}-{current_year}-001"

    return {
        "next_admission_number": next_admission_number,
        "highest_existing_number": highest_num if highest_num >= 0 else None,
    }


@router.get("/{student_id}", response_model=StudentResponse)
async def get_student_by_id(
    student_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> StudentResponse:
    """
    Get student details by ID.
    - ADMIN & TEACHER: Full access within tenant.
    - STUDENT: Strictly restricted to their own ID. Blocked with HTTP 403 for any other student.
    """
    check_student_self_access(student_id, current_user)

    stmt = (
        select(Student)
        .where(
            Student.id == student_id,
            Student.tenant_id == current_user.tenant_id,
        )
        .options(selectinload(Student.user), selectinload(Student.class_))
    )
    student = (await db.execute(stmt)).scalar_one_or_none()
    if not student:
        raise ResourceNotFoundException("Student", student_id)

    return StudentResponse.model_validate(student)


@router.get("/{student_id}/trends", response_model=StudentTrendsResponse)
async def get_student_improvement_trends(
    student_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> StudentTrendsResponse:
    """
    Calculates chapter-wise marks, score trends, and subject-wise progression.
    - ADMIN & TEACHER: Access within tenant.
    - STUDENT: Allowed ONLY for their own student_id; returns HTTP 403 for others.
    """
    check_student_self_access(student_id, current_user)

    # Verify student exists in tenant
    stmt_student = select(Student).where(
        Student.id == student_id,
        Student.tenant_id == current_user.tenant_id,
    )
    student = (await db.execute(stmt_student)).scalar_one_or_none()
    if not student:
        raise ResourceNotFoundException("Student", student_id)

    trends = await StudentAnalyticsService.get_student_trends(
        db=db,
        tenant_id=current_user.tenant_id,
        student_id=student_id,
    )
    return trends


@router.patch("/{student_id}", response_model=StudentResponse)
async def update_student(
    student_id: uuid.UUID,
    payload: StudentUpdate,
    current_user: User = Depends(require_roles(UserRole.ADMIN, UserRole.TEACHER)),
    db: AsyncSession = Depends(get_db),
) -> StudentResponse:
    """Update student profile details (ADMIN or TEACHER)."""
    stmt = (
        select(Student)
        .where(
            Student.id == student_id,
            Student.tenant_id == current_user.tenant_id,
        )
        .options(selectinload(Student.user), selectinload(Student.class_))
    )
    student = (await db.execute(stmt)).scalar_one_or_none()
    if not student:
        raise ResourceNotFoundException("Student", student_id)

    has_class_change = (
        payload.class_id is not None
        or (payload.class_name is not None and payload.section is not None)
        or payload.session is not None
        or payload.academic_year is not None
    )
    if has_class_change:
        resolved_class = await resolve_or_create_class(
            db=db,
            tenant_id=current_user.tenant_id,
            class_id=payload.class_id or student.class_id,
            class_name=payload.class_name or (student.class_.name if student.class_ else None),
            section=payload.section or (student.class_.section if student.class_ else None),
            session=payload.session or payload.academic_year or (student.class_.academic_year if student.class_ else None),
            academic_year=payload.academic_year,
        )
        if not resolved_class:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Selected class not found")
        student.class_id = resolved_class.id
        student.class_ = resolved_class

    if payload.admission_number is not None:
        adm = payload.admission_number.strip()
        if adm != student.admission_number:
            chk_adm = select(Student).where(
                Student.tenant_id == current_user.tenant_id,
                Student.admission_number == adm,
                Student.id != student.id,
            )
            if (await db.execute(chk_adm)).scalar_one_or_none():
                raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=f"Admission number '{adm}' already in use")
            student.admission_number = adm

    target_roll = payload.roll_number.strip() if payload.roll_number is not None else student.roll_number
    if (payload.roll_number is not None and target_roll != student.roll_number) or has_class_change:
        chk_roll = select(Student).where(
            Student.tenant_id == current_user.tenant_id,
            Student.class_id == student.class_id,
            Student.roll_number == target_roll,
            Student.id != student.id,
        )
        if (await db.execute(chk_roll)).scalar_one_or_none():
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=f"Roll number '{target_roll}' already in use in this class")
    if payload.roll_number is not None:
        student.roll_number = target_roll
    if payload.admission_date is not None:
        student.admission_date = payload.admission_date
        student.enrollment_date = payload.admission_date
    if payload.date_of_birth is not None:
        student.date_of_birth = payload.date_of_birth
    if payload.gender is not None:
        student.gender = payload.gender
    if payload.father_name is not None:
        student.father_name = payload.father_name.strip()
    if payload.father_contact is not None:
        student.father_contact = payload.father_contact.strip()
    if payload.mother_name is not None:
        student.mother_name = payload.mother_name.strip()
    if payload.mother_contact is not None:
        student.mother_contact = payload.mother_contact.strip()
    if payload.address is not None:
        student.address = payload.address.strip()

    # Status & Withdrawal management
    from datetime import date as dt_date
    if payload.status is not None:
        clean_status = payload.status.strip()
        student.status = clean_status
        if clean_status in ("Withdrawn", "Inactive"):
            if student.user:
                student.user.is_active = False
            if payload.withdrawal_date is not None:
                student.withdrawal_date = payload.withdrawal_date
            elif not student.withdrawal_date and clean_status == "Withdrawn":
                student.withdrawal_date = dt_date.today()
            if payload.withdrawal_reason is not None:
                student.withdrawal_reason = payload.withdrawal_reason.strip()
        elif clean_status == "Active":
            if student.user:
                student.user.is_active = True
            student.withdrawal_date = None
            student.withdrawal_reason = None

    if payload.withdrawal_date is not None and payload.status is None:
        student.withdrawal_date = payload.withdrawal_date
    if payload.withdrawal_reason is not None and payload.status is None:
        student.withdrawal_reason = payload.withdrawal_reason.strip()

    # Linked User login updates
    if student.user:
        if payload.full_name is not None:
            student.user.full_name = payload.full_name.strip()
        if payload.email is not None and payload.email.lower().strip() != student.user.email:
            new_email = payload.email.lower().strip()
            chk_email = select(User).where(
                User.tenant_id == current_user.tenant_id,
                User.email == new_email,
                User.id != student.user.id,
            )
            if (await db.execute(chk_email)).scalar_one_or_none():
                raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=f"Email '{new_email}' already in use")
            student.user.email = new_email

    await db.flush()
    stmt_full = (
        select(Student)
        .where(Student.id == student.id)
        .options(selectinload(Student.user), selectinload(Student.class_))
    )
    student_loaded = (await db.execute(stmt_full)).scalar_one()
    return StudentResponse.model_validate(student_loaded)


@router.delete("/{student_id}", response_model=MessageResponse)
async def delete_student(
    student_id: uuid.UUID,
    current_user: User = Depends(require_roles(UserRole.ADMIN)),
    db: AsyncSession = Depends(get_db),
) -> MessageResponse:
    """Delete student and linked user account (ADMIN only)."""
    stmt = (
        select(Student)
        .where(
            Student.id == student_id,
            Student.tenant_id == current_user.tenant_id,
        )
        .options(selectinload(Student.user))
    )
    student = (await db.execute(stmt)).scalar_one_or_none()
    if not student:
        raise ResourceNotFoundException("Student", student_id)

    user = student.user
    await db.delete(student)
    if user:
        await db.delete(user)
    await db.flush()
    return MessageResponse(message=f"Student '{student.admission_number}' deleted")
