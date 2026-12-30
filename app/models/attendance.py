import enum
import uuid
from datetime import date
from typing import Optional
from sqlalchemy import Date, Enum, ForeignKey, Index, String, UniqueConstraint, Uuid
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.models.base import TenantScopedBase


class AttendanceStatus(str, enum.Enum):
    PRESENT = "PRESENT"
    ABSENT = "ABSENT"
    LATE = "LATE"
    EXCUSED = "EXCUSED"


class Attendance(TenantScopedBase):
    """
    Daily attendance record for a student in a class.
    """
    __tablename__ = "attendance"
    __table_args__ = (
        UniqueConstraint("tenant_id", "student_id", "date", name="uq_attendance_tenant_student_date"),
        # Composite indexes on (tenant_id, student_id) and (tenant_id, class_id, date)
        Index("ix_attendance_composite_tenant_student", "tenant_id", "student_id"),
        Index("ix_attendance_composite_tenant_class_date", "tenant_id", "class_id", "date"),
    )

    student_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("students.id", ondelete="CASCADE"),
        nullable=False,
        index=True
    )
    class_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("classes.id", ondelete="CASCADE"),
        nullable=False,
        index=True
    )
    date: Mapped[date] = mapped_column(Date, nullable=False, default=date.today)
    status: Mapped[AttendanceStatus] = mapped_column(
        Enum(AttendanceStatus, name="attendance_status_enum", native_enum=False),
        nullable=False,
        default=AttendanceStatus.PRESENT
    )
    remarks: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    marked_by_user_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True
    )

    # Relationships
    student: Mapped["Student"] = relationship("Student", back_populates="attendance_records")
    class_: Mapped["Class"] = relationship("Class")
