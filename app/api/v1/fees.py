import math
import re
import uuid
from datetime import date, datetime
from decimal import Decimal
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload
from app.api.deps import get_current_user, get_db, require_roles
from app.core.exceptions import ResourceNotFoundException
from app.models.academic import Class
from app.models.fee import FeeRecord
from app.models.student import Student
from app.models.tenant import Tenant
from app.models.user import User, UserRole
from app.schemas.common import MessageResponse
from app.schemas.fee import (
    FeeCreate,
    FeeDashboardResponse,
    FeeResponse,
    FeeSummaryStats,
    FeeUpdate,
    MonthlyCollectionItem,
)

router = APIRouter(prefix="/fees", tags=["Fees Collection"])

MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]


async def generate_receipt_number(db: AsyncSession, tenant_id: uuid.UUID, session_str: str) -> str:
    """
    Generate sequential official fee receipt number e.g. APX/26-27/0001
    using tenant code, short session, and sequential zero-padded counter.
    """
    stmt_tenant = select(Tenant).where(Tenant.id == tenant_id)
    tenant = (await db.execute(stmt_tenant)).scalar_one_or_none()
    subdomain = tenant.subdomain.upper() if tenant else "INST"
    if subdomain == "APEX":
        code = "APX"
    elif len(subdomain) >= 3:
        code = subdomain[:4]
    else:
        code = subdomain

    clean_sess = session_str.strip() if session_str else "2026-2027"
    if "-" in clean_sess:
        parts = clean_sess.split("-")
        sess_short = f"{parts[0][-2:]}-{parts[1][-2:]}"
    else:
        sess_short = clean_sess[-5:]

    prefix = f"{code}/{sess_short}/"

    stmt_existing = select(FeeRecord.receipt_no).where(
        FeeRecord.tenant_id == tenant_id,
        FeeRecord.receipt_no.isnot(None),
    )
    existing_receipts = (await db.execute(stmt_existing)).scalars().all()

    highest_counter = 0
    for r in existing_receipts:
        if not r:
            continue
        m = re.search(r"/(\d+)$", r.strip())
        if m:
            try:
                val = int(m.group(1))
                if val > highest_counter:
                    highest_counter = val
            except ValueError:
                pass

    next_counter = highest_counter + 1
    return f"{prefix}{next_counter:04d}"


@router.get("", response_model=FeeDashboardResponse)
async def list_fees(
    page: int = Query(1, ge=1, description="Page number"),
    page_size: int = Query(20, ge=1, le=100, description="Page size"),
    class_id: Optional[uuid.UUID] = Query(None, description="Filter by class"),
    status_filter: Optional[str] = Query(None, alias="status", description="Filter by status (Paid, Pending, Overdue, All)"),
    search: Optional[str] = Query(None, description="Search by student name or admission number"),
    session: Optional[str] = Query(None, description="Academic session e.g. 2026-2027"),
    current_user: User = Depends(require_roles(UserRole.ADMIN, UserRole.STUDENT)),
    db: AsyncSession = Depends(get_db),
) -> FeeDashboardResponse:
    """
    List fee collection records and aggregated statistics.
    - ADMIN: View all records in tenant, filterable by class, status, and search.
    - STUDENT: Strictly view only their own fee records.
    - TEACHER: Blocked with HTTP 403 Forbidden.
    """
    is_student = current_user.role == UserRole.STUDENT
    student_id = current_user.student_profile.id if is_student and current_user.student_profile else None

    if is_student and not student_id:
        raise ResourceNotFoundException("Student profile not found for current user")

    # Base query for records
    base_query = (
        select(FeeRecord)
        .where(FeeRecord.tenant_id == current_user.tenant_id)
        .join(FeeRecord.student)
        .join(Student.user)
    )

    if is_student:
        base_query = base_query.where(FeeRecord.student_id == student_id)
    else:
        if class_id:
            base_query = base_query.where(Student.class_id == class_id)
        if status_filter and status_filter.strip() and status_filter.strip().lower() != "all":
            clean_status = status_filter.strip().capitalize()
            base_query = base_query.where(func.lower(FeeRecord.status) == clean_status.lower())
        if session and session.strip():
            base_query = base_query.where(FeeRecord.session == session.strip())
        if search and search.strip():
            term = f"%{search.strip()}%"
            base_query = base_query.where(
                or_(
                    User.full_name.ilike(term),
                    Student.admission_number.ilike(term),
                    Student.roll_number.ilike(term),
                )
            )

    # 1. Total records count
    count_stmt = select(func.count()).select_from(base_query.subquery())
    total_count = (await db.execute(count_stmt)).scalar() or 0

    # 2. Paginated results with eager loading
    offset = (page - 1) * page_size
    records_query = (
        base_query.options(
            selectinload(FeeRecord.student).selectinload(Student.user),
            selectinload(FeeRecord.student).selectinload(Student.class_),
        )
        .order_by(FeeRecord.due_date.desc(), FeeRecord.created_at.desc())
        .offset(offset)
        .limit(page_size)
    )
    records_result = await db.execute(records_query)
    fee_records = records_result.scalars().all()

    # 3. Aggregate Stats across the active scope (tenant or student)
    stats_query = select(FeeRecord).where(FeeRecord.tenant_id == current_user.tenant_id)
    if is_student:
        stats_query = stats_query.where(FeeRecord.student_id == student_id)
    elif class_id:
        stats_query = stats_query.join(FeeRecord.student).where(Student.class_id == class_id)

    all_fees_result = await db.execute(stats_query)
    all_scoped_fees = all_fees_result.scalars().all()

    total_amount = Decimal("0.00")
    total_tuition = Decimal("0.00")
    total_miscellaneous = Decimal("0.00")
    paid_amount = Decimal("0.00")
    pending_amount = Decimal("0.00")
    overdue_amount = Decimal("0.00")

    monthly_collections = {m: 0.0 for m in MONTH_NAMES}
    monthly_counts = {m: 0 for m in MONTH_NAMES}

    today = date.today()

    for fee in all_scoped_fees:
        tuition = fee.tuition_fee or Decimal("0.00")
        misc = fee.miscellaneous_fee or Decimal("0.00")
        tot = fee.total_amount if fee.total_amount is not None else (tuition + misc)

        total_amount += tot
        total_tuition += tuition
        total_miscellaneous += misc

        st = fee.status.strip().capitalize() if fee.status else "Pending"

        if st == "Paid":
            paid_amount += tot
            # Determine month for collection trend
            ref_date = fee.paid_date or fee.due_date
            if ref_date and 1 <= ref_date.month <= 12:
                m_name = MONTH_NAMES[ref_date.month - 1]
                monthly_collections[m_name] += float(tot)
                monthly_counts[m_name] += 1
        elif st == "Overdue":
            overdue_amount += tot
        else:
            pending_amount += tot

    monthly_trend = [
        MonthlyCollectionItem(
            month=m,
            amount=round(monthly_collections[m], 2),
            count=monthly_counts[m],
        )
        for m in MONTH_NAMES
    ]

    stats = FeeSummaryStats(
        total_amount=round(float(total_amount), 2),
        total_tuition=round(float(total_tuition), 2),
        total_miscellaneous=round(float(total_miscellaneous), 2),
        paid_amount=round(float(paid_amount), 2),
        pending_amount=round(float(pending_amount), 2),
        overdue_amount=round(float(overdue_amount), 2),
        monthly_trend=monthly_trend,
    )

    pages = math.ceil(total_count / page_size) if total_count > 0 else 0

    return FeeDashboardResponse(
        items=[FeeResponse.model_validate(f) for f in fee_records],
        total=total_count,
        page=page,
        page_size=page_size,
        pages=pages,
        stats=stats,
    )


@router.post("", response_model=FeeResponse, status_code=status.HTTP_201_CREATED)
async def create_fee_record(
    payload: FeeCreate,
    current_user: User = Depends(require_roles(UserRole.ADMIN)),
    db: AsyncSession = Depends(get_db),
) -> FeeResponse:
    """
    Create a new fee record for a student.
    Allowed: ADMIN only.
    """
    # Verify student exists in current tenant
    stmt_student = select(Student).where(
        Student.id == payload.student_id,
        Student.tenant_id == current_user.tenant_id,
    )
    student = (await db.execute(stmt_student)).scalar_one_or_none()
    if not student:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Student ID {payload.student_id} not found in this institute",
        )

    # Auto-calculate total_amount if not specified or ensure consistency
    tuition = payload.tuition_fee or Decimal("0.00")
    misc = payload.miscellaneous_fee or Decimal("0.00")
    calculated_total = payload.total_amount if payload.total_amount is not None else (tuition + misc)

    # Normalize status
    clean_status = payload.status.strip().capitalize() if payload.status else "Pending"
    session_val = payload.session.strip() if payload.session else "2026-2027"

    if clean_status == "Paid":
        paid_date = payload.paid_date or date.today()
        reference_date = payload.reference_date or paid_date
        payment_mode = (
            payload.payment_mode.strip()
            if payload.payment_mode and payload.payment_mode.strip()
            else "Online Payment"
        )
        reference_no = (
            payload.reference_no.strip()
            if payload.reference_no and payload.reference_no.strip()
            else None
        )
        receipt_no = (
            payload.receipt_no.strip()
            if payload.receipt_no and payload.receipt_no.strip()
            else None
        )
        if not receipt_no:
            receipt_no = await generate_receipt_number(db, current_user.tenant_id, session_val)
    else:
        # Pending or Overdue: never store payment settlement details
        paid_date = None
        payment_mode = None
        reference_no = None
        reference_date = None
        receipt_no = None

    fee_record = FeeRecord(
        tenant_id=current_user.tenant_id,
        student_id=student.id,
        session=session_val,
        due_date=payload.due_date,
        paid_date=paid_date,
        tuition_fee=tuition,
        miscellaneous_fee=misc,
        total_amount=calculated_total,
        status=clean_status,
        receipt_no=receipt_no,
        payment_mode=payment_mode,
        reference_no=reference_no,
        reference_date=reference_date,
        remarks=payload.remarks.strip() if payload.remarks else None,
    )
    db.add(fee_record)
    await db.flush()

    # Load relations for response
    stmt_full = (
        select(FeeRecord)
        .where(FeeRecord.id == fee_record.id)
        .options(
            selectinload(FeeRecord.student).selectinload(Student.user),
            selectinload(FeeRecord.student).selectinload(Student.class_),
        )
    )
    loaded_fee = (await db.execute(stmt_full)).scalar_one()
    return FeeResponse.model_validate(loaded_fee)


@router.patch("/{fee_id}", response_model=FeeResponse)
async def update_fee_record(
    fee_id: uuid.UUID,
    payload: FeeUpdate,
    current_user: User = Depends(require_roles(UserRole.ADMIN)),
    db: AsyncSession = Depends(get_db),
) -> FeeResponse:
    """
    Update a fee record (tuition, miscellaneous, status, paid date, payment mode).
    Allowed: ADMIN only.
    """
    stmt = (
        select(FeeRecord)
        .where(FeeRecord.id == fee_id, FeeRecord.tenant_id == current_user.tenant_id)
        .options(
            selectinload(FeeRecord.student).selectinload(Student.user),
            selectinload(FeeRecord.student).selectinload(Student.class_),
        )
    )
    fee = (await db.execute(stmt)).scalar_one_or_none()
    if not fee:
        raise ResourceNotFoundException("FeeRecord", fee_id)

    if payload.session is not None:
        fee.session = payload.session.strip()
    if payload.due_date is not None:
        fee.due_date = payload.due_date
    if payload.tuition_fee is not None:
        fee.tuition_fee = payload.tuition_fee
    if payload.miscellaneous_fee is not None:
        fee.miscellaneous_fee = payload.miscellaneous_fee

    # Auto-recalculate total_amount if amounts changed and total not manually overridden
    if payload.total_amount is not None:
        fee.total_amount = payload.total_amount
    elif payload.tuition_fee is not None or payload.miscellaneous_fee is not None:
        fee.total_amount = fee.tuition_fee + fee.miscellaneous_fee

    if payload.status is not None:
        fee.status = payload.status.strip().capitalize()

    if payload.remarks is not None:
        fee.remarks = payload.remarks.strip() or None

    if fee.status == "Paid":
        if payload.paid_date is not None:
            fee.paid_date = payload.paid_date
        elif not fee.paid_date:
            fee.paid_date = date.today()

        if payload.payment_mode is not None:
            fee.payment_mode = payload.payment_mode.strip() or "Online Payment"
        elif not fee.payment_mode:
            fee.payment_mode = "Online Payment"

        if payload.reference_no is not None:
            fee.reference_no = payload.reference_no.strip() or None

        if payload.reference_date is not None:
            fee.reference_date = payload.reference_date
        elif not fee.reference_date:
            fee.reference_date = fee.paid_date

        if payload.receipt_no is not None:
            fee.receipt_no = payload.receipt_no.strip() or None
        if not fee.receipt_no:
            fee.receipt_no = await generate_receipt_number(db, current_user.tenant_id, fee.session)
    else:
        # Pending or Overdue: explicitly clear payment settlement fields
        fee.payment_mode = None
        fee.paid_date = None
        fee.reference_no = None
        fee.reference_date = None
        fee.receipt_no = None

    await db.flush()

    stmt_full = (
        select(FeeRecord)
        .where(FeeRecord.id == fee.id)
        .options(
            selectinload(FeeRecord.student).selectinload(Student.user),
            selectinload(FeeRecord.student).selectinload(Student.class_),
        )
    )
    loaded_fee = (await db.execute(stmt_full)).scalar_one()
    return FeeResponse.model_validate(loaded_fee)


@router.delete("/{fee_id}", response_model=MessageResponse)
async def delete_fee_record(
    fee_id: uuid.UUID,
    current_user: User = Depends(require_roles(UserRole.ADMIN)),
    db: AsyncSession = Depends(get_db),
) -> MessageResponse:
    """
    Delete a fee record.
    Allowed: ADMIN only.
    """
    stmt = select(FeeRecord).where(
        FeeRecord.id == fee_id,
        FeeRecord.tenant_id == current_user.tenant_id,
    )
    fee = (await db.execute(stmt)).scalar_one_or_none()
    if not fee:
        raise ResourceNotFoundException("FeeRecord", fee_id)

    await db.delete(fee)
    await db.flush()
    return MessageResponse(message="Fee record deleted successfully")
