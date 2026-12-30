from collections import defaultdict
from datetime import date, timedelta
import uuid
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from app.api.deps import check_student_self_access, get_current_user, get_db, require_roles
from app.core.exceptions import ResourceNotFoundException
from app.models.academic import Class
from app.models.attendance import Attendance, AttendanceStatus
from app.models.student import Student
from app.models.user import User, UserRole
from app.schemas.attendance import (
    AttendanceBarItem,
    AttendanceBatchCreate,
    AttendanceDashboardAnalytics,
    AttendanceResponse,
    AttendanceUpdate,
    StudentAttendanceStatsResponse,
)
from app.schemas.common import MessageResponse
from app.services.student_service import StudentAnalyticsService

router = APIRouter(prefix="/attendance", tags=["Attendance Tracking"])


@router.post("/batch", response_model=List[AttendanceResponse], status_code=status.HTTP_201_CREATED)
async def batch_mark_attendance(
    payload: AttendanceBatchCreate,
    current_user: User = Depends(require_roles(UserRole.TEACHER, UserRole.ADMIN)),
    db: AsyncSession = Depends(get_db),
) -> List[AttendanceResponse]:
    """
    Record or update attendance for students in a class on a specific date.
    Allowed: TEACHER and ADMIN.
    """
    # Verify class
    stmt_class = select(Class).where(
        Class.id == payload.class_id,
        Class.tenant_id == current_user.tenant_id,
    )
    if not (await db.execute(stmt_class)).scalar_one_or_none():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Class not found")

    saved_records: List[Attendance] = []

    for entry in payload.entries:
        # Verify student exists in tenant
        stmt_st = select(Student).where(
            Student.id == entry.student_id,
            Student.tenant_id == current_user.tenant_id,
        )
        if not (await db.execute(stmt_st)).scalar_one_or_none():
            continue

        # Check existing attendance record on this date
        stmt_att = select(Attendance).where(
            Attendance.tenant_id == current_user.tenant_id,
            Attendance.student_id == entry.student_id,
            Attendance.date == payload.date,
        )
        existing = (await db.execute(stmt_att)).scalar_one_or_none()

        if existing:
            existing.status = entry.status
            existing.remarks = entry.remarks
            existing.marked_by_user_id = current_user.id
            saved_records.append(existing)
        else:
            rec = Attendance(
                tenant_id=current_user.tenant_id,
                student_id=entry.student_id,
                class_id=payload.class_id,
                date=payload.date,
                status=entry.status,
                remarks=entry.remarks,
                marked_by_user_id=current_user.id,
            )
            db.add(rec)
            saved_records.append(rec)

    await db.flush()
    for r in saved_records:
        await db.refresh(r)

    return [AttendanceResponse.model_validate(r) for r in saved_records]


@router.get("/class/{class_id}", response_model=List[AttendanceResponse])
async def get_class_attendance_by_date(
    class_id: uuid.UUID,
    date: date = Query(..., description="Attendance date (YYYY-MM-DD)"),
    current_user: User = Depends(require_roles(UserRole.TEACHER, UserRole.ADMIN)),
    db: AsyncSession = Depends(get_db),
) -> List[AttendanceResponse]:
    """Retrieve existing attendance records for a class on a specific date."""
    stmt = (
        select(Attendance)
        .where(
            Attendance.tenant_id == current_user.tenant_id,
            Attendance.class_id == class_id,
            Attendance.date == date,
        )
    )
    result = await db.execute(stmt)
    records = result.scalars().all()
    return [AttendanceResponse.model_validate(r) for r in records]


@router.put("/{attendance_id}", response_model=AttendanceResponse)
async def update_attendance_record(
    attendance_id: uuid.UUID,
    payload: AttendanceUpdate,
    current_user: User = Depends(require_roles(UserRole.TEACHER, UserRole.ADMIN)),
    db: AsyncSession = Depends(get_db),
) -> AttendanceResponse:
    """Update single attendance entry (TEACHER and ADMIN only)."""
    stmt = select(Attendance).where(
        Attendance.id == attendance_id,
        Attendance.tenant_id == current_user.tenant_id,
    )
    rec = (await db.execute(stmt)).scalar_one_or_none()
    if not rec:
        raise ResourceNotFoundException("Attendance", attendance_id)

    if payload.status is not None:
        rec.status = payload.status
    if payload.remarks is not None:
        rec.remarks = payload.remarks
    rec.marked_by_user_id = current_user.id

    await db.flush()
    await db.refresh(rec)
    return AttendanceResponse.model_validate(rec)


@router.get("/student/{student_id}", response_model=StudentAttendanceStatsResponse)
async def get_student_attendance(
    student_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> StudentAttendanceStatsResponse:
    """
    Get attendance summary, stats, and daily history for a student.
    - ADMIN and TEACHER: Allowed within tenant.
    - STUDENT: Allowed ONLY for their own student_id. Blocked with HTTP 403 for others.
    """
    check_student_self_access(student_id, current_user)

    # Verify student exists in tenant
    stmt_st = select(Student).where(
        Student.id == student_id,
        Student.tenant_id == current_user.tenant_id,
    )
    if not (await db.execute(stmt_st)).scalar_one_or_none():
        raise ResourceNotFoundException("Student", student_id)

    stats = await StudentAnalyticsService.get_student_attendance_stats(
        db=db,
        tenant_id=current_user.tenant_id,
        student_id=student_id,
    )
    return stats


@router.get("/my-attendance", response_model=StudentAttendanceStatsResponse)
async def get_my_attendance(
    current_user: User = Depends(require_roles(UserRole.STUDENT)),
    db: AsyncSession = Depends(get_db),
) -> StudentAttendanceStatsResponse:
    """Convenience endpoint for logged-in students to fetch their own attendance analytics."""
    if not current_user.student_profile:
        raise ResourceNotFoundException("Student profile not found for current user")

    stats = await StudentAnalyticsService.get_student_attendance_stats(
        db=db,
        tenant_id=current_user.tenant_id,
        student_id=current_user.student_profile.id,
    )
    return stats


@router.get("/analytics", response_model=AttendanceDashboardAnalytics)
async def get_attendance_analytics(
    timeframe: str = Query("weekly", description="Timeframe filter: weekly, last_week, monthly"),
    class_id: Optional[uuid.UUID] = Query(None, description="Filter strictly by class_id"),
    grade_name: Optional[str] = Query(None, description="Filter by grade name, e.g. Grade 10, Grade 9"),
    current_user: User = Depends(require_roles(UserRole.ADMIN, UserRole.TEACHER)),
    db: AsyncSession = Depends(get_db),
) -> AttendanceDashboardAnalytics:
    """
    Returns live student attendance analytics for the admin and teacher dashboards.
    Strictly measures ONLY enrolled students' attendance.
    Supports filtering by timeframe (weekly, last_week, monthly) and class / grade.
    """
    # 1. Base query for enrolled active students in scope (strictly student attendance)
    stmt_students = select(Student.id, Student.class_id).where(
        Student.tenant_id == current_user.tenant_id,
        Student.status == "Active",
    )
    if class_id:
        stmt_students = stmt_students.where(Student.class_id == class_id)
    elif grade_name and grade_name.strip() and grade_name.strip().lower() != "all":
        cleaned_grade = grade_name.strip()
        stmt_students = stmt_students.join(Class, Student.class_id == Class.id).where(
            Class.name.ilike(f"{cleaned_grade}%")
        )

    res_students = await db.execute(stmt_students)
    student_rows = res_students.all()
    student_ids = [s[0] for s in student_rows]
    total_enrolled_in_scope = len(student_ids)

    # 2. Determine date intervals based on timeframe
    today = date.today()
    intervals = []

    if timeframe == "last_week":
        # Monday to Friday of previous week
        last_monday = today - timedelta(days=today.weekday() + 7)
        for i in range(5):
            d = last_monday + timedelta(days=i)
            intervals.append({
                "label": d.strftime("%a"),
                "date_str": d.isoformat(),
                "start_date": d,
                "end_date": d,
            })
    elif timeframe == "monthly":
        # Past 4 weeks (7 days each) leading to today
        for w in range(3, -1, -1):
            w_end = today - timedelta(days=w * 7)
            w_start = w_end - timedelta(days=6)
            intervals.append({
                "label": f"Wk {4 - w}",
                "date_str": f"{w_start.strftime('%b %d')} - {w_end.strftime('%b %d')}",
                "start_date": w_start,
                "end_date": w_end,
            })
    else:  # "weekly" (default)
        # Monday to Friday of current week
        monday = today - timedelta(days=today.weekday())
        for i in range(5):
            d = monday + timedelta(days=i)
            intervals.append({
                "label": d.strftime("%a"),
                "date_str": d.isoformat(),
                "start_date": d,
                "end_date": d,
            })

    # 3. Query student attendance records in the required interval range
    min_date = min(item["start_date"] for item in intervals)
    max_date = max(item["end_date"] for item in intervals)

    date_status_map = defaultdict(lambda: {"present": 0, "absent": 0})
    if student_ids:
        stmt_att = (
            select(Attendance.date, Attendance.status, func.count(Attendance.id))
            .where(
                Attendance.tenant_id == current_user.tenant_id,
                Attendance.student_id.in_(student_ids),
                Attendance.date >= min_date,
                Attendance.date <= max_date,
            )
            .group_by(Attendance.date, Attendance.status)
        )
        res_att = await db.execute(stmt_att)
        for att_date, att_status, count in res_att.all():
            if att_status in (AttendanceStatus.PRESENT, AttendanceStatus.LATE):
                date_status_map[att_date]["present"] += count
            elif att_status in (AttendanceStatus.ABSENT, AttendanceStatus.EXCUSED):
                date_status_map[att_date]["absent"] += count

    # 4. Construct chart data items
    chart_items: List[AttendanceBarItem] = []
    for item in intervals:
        s_date = item["start_date"]
        e_date = item["end_date"]
        curr = s_date
        int_present = 0
        int_absent = 0
        while curr <= e_date:
            if curr in date_status_map:
                int_present += date_status_map[curr]["present"]
                int_absent += date_status_map[curr]["absent"]
            curr += timedelta(days=1)

        int_total = int_present + int_absent
        pct = round((int_present / int_total * 100), 1) if int_total > 0 else 0.0

        chart_items.append(
            AttendanceBarItem(
                day=item["label"],
                date=item["date_str"],
                present=int_present,
                absent=int_absent,
                total=int_total,
                percentage=pct,
            )
        )

    # 5. Live overall student attendance rate across the institute or filtered scope
    if student_ids:
        stmt_overall = (
            select(Attendance.status, func.count(Attendance.id))
            .where(
                Attendance.tenant_id == current_user.tenant_id,
                Attendance.student_id.in_(student_ids),
            )
            .group_by(Attendance.status)
        )
        res_overall = await db.execute(stmt_overall)
        overall_rows = res_overall.all()
        all_present = sum(c for s, c in overall_rows if s in (AttendanceStatus.PRESENT, AttendanceStatus.LATE))
        all_absent = sum(c for s, c in overall_rows if s in (AttendanceStatus.ABSENT, AttendanceStatus.EXCUSED))
        all_total = all_present + all_absent
        overall_rate = round((all_present / all_total * 100), 1) if all_total > 0 else 100.0
    else:
        overall_rate = 100.0

    # Human-readable filter label
    filter_label = "All Classes"
    if class_id:
        cls_stmt = select(Class).where(Class.id == class_id, Class.tenant_id == current_user.tenant_id)
        cls_obj = (await db.execute(cls_stmt)).scalar_one_or_none()
        filter_label = f"{cls_obj.name} - {cls_obj.section}" if cls_obj else "Selected Class"
    elif grade_name and grade_name.strip() and grade_name.strip().lower() != "all":
        filter_label = grade_name.strip()

    return AttendanceDashboardAnalytics(
        timeframe=timeframe,
        filter_label=filter_label,
        overall_attendance_rate=overall_rate,
        total_students=total_enrolled_in_scope,
        chart_data=chart_items,
    )
