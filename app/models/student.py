import uuid
from datetime import date
from typing import List, Optional
from sqlalchemy import Date, ForeignKey, Index, String, Text, UniqueConstraint, Uuid
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.models.base import TenantScopedBase


class Student(TenantScopedBase):
    """
    Student profile entity linked to a User account and enrolled in a Class.
    """
    __tablename__ = "students"
    __table_args__ = (
        UniqueConstraint("tenant_id", "admission_number", name="uq_students_tenant_admission"),
        UniqueConstraint("tenant_id", "class_id", "roll_number", name="uq_students_tenant_class_roll"),
        # Composite indexes for high concurrency search & filtering
        Index("ix_students_composite_tenant_class", "tenant_id", "class_id"),
        Index("ix_students_composite_tenant_student", "tenant_id", "id"),
    )

    user_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        unique=True,
        nullable=False,
        index=True
    )
    class_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("classes.id", ondelete="RESTRICT"),
        nullable=False,
        index=True
    )
    admission_number: Mapped[str] = mapped_column(String(100), nullable=False)
    roll_number: Mapped[str] = mapped_column(String(50), nullable=False)
    admission_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True, default=date.today)
    date_of_birth: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    gender: Mapped[Optional[str]] = mapped_column(String(20), nullable=True)
    father_name: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    father_contact: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    mother_name: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    mother_contact: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    address: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    enrollment_date: Mapped[date] = mapped_column(Date, nullable=False, default=date.today)
    status: Mapped[str] = mapped_column(String(30), nullable=False, default="Active")
    withdrawal_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    withdrawal_reason: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    # Relationships
    tenant: Mapped["Tenant"] = relationship("Tenant", back_populates="students")
    user: Mapped["User"] = relationship("User", back_populates="student_profile")
    class_: Mapped["Class"] = relationship("Class", back_populates="students")
    marks: Mapped[List["Mark"]] = relationship(
        "Mark", back_populates="student", cascade="all, delete-orphan"
    )
    attendance_records: Mapped[List["Attendance"]] = relationship(
        "Attendance", back_populates="student", cascade="all, delete-orphan"
    )
    fee_records: Mapped[List["FeeRecord"]] = relationship(
        "FeeRecord", back_populates="student", cascade="all, delete-orphan"
    )
