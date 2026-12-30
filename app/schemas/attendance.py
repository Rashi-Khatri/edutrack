import uuid
from datetime import date, datetime
from decimal import Decimal
from typing import List, Optional
from pydantic import BaseModel, ConfigDict
from app.models.attendance import AttendanceStatus


class AttendanceEntryItem(BaseModel):
    student_id: uuid.UUID
    status: AttendanceStatus = AttendanceStatus.PRESENT
    remarks: Optional[str] = None


class AttendanceBatchCreate(BaseModel):
    class_id: uuid.UUID
    date: date
    entries: List[AttendanceEntryItem]


class AttendanceUpdate(BaseModel):
    status: Optional[AttendanceStatus] = None
    remarks: Optional[str] = None


class AttendanceResponse(BaseModel):
    id: uuid.UUID
    tenant_id: uuid.UUID
    student_id: uuid.UUID
    class_id: uuid.UUID
    date: date
    status: AttendanceStatus
    remarks: Optional[str] = None
    marked_by_user_id: Optional[uuid.UUID] = None
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class StudentAttendanceStatsResponse(BaseModel):
    student_id: uuid.UUID
    total_days: int
    present_days: int
    absent_days: int
    late_days: int
    excused_days: int
    attendance_percentage: Decimal
    records: List[AttendanceResponse]


class AttendanceBarItem(BaseModel):
    day: str
    date: Optional[str] = None
    present: int
    absent: int
    total: int
    percentage: float


class AttendanceDashboardAnalytics(BaseModel):
    timeframe: str
    filter_label: str
    overall_attendance_rate: float
    total_students: int
    chart_data: List[AttendanceBarItem]

