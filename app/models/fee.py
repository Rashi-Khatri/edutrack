import uuid
from datetime import date
from decimal import Decimal
from typing import Optional
from sqlalchemy import Date, ForeignKey, Index, Numeric, String, Text, Uuid
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.models.base import TenantScopedBase


class FeeRecord(TenantScopedBase):
    """
    FeeRecord entity tracking student fees (tuition, miscellaneous, totals) and payments.
    """
    __tablename__ = "fee_records"
    __table_args__ = (
        Index("ix_fees_composite_tenant_student", "tenant_id", "student_id"),
        Index("ix_fees_composite_tenant_status", "tenant_id", "status"),
        Index("ix_fees_composite_tenant_due", "tenant_id", "due_date"),
    )

    student_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("students.id", ondelete="CASCADE"),
        nullable=False,
        index=True
    )
    session: Mapped[str] = mapped_column(String(20), nullable=False, default="2026-2027")
    due_date: Mapped[date] = mapped_column(Date, nullable=False)
    paid_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    tuition_fee: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False, default=Decimal("0.00"))
    miscellaneous_fee: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False, default=Decimal("0.00"))
    total_amount: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False, default=Decimal("0.00"))
    status: Mapped[str] = mapped_column(String(30), nullable=False, default="Pending")  # 'Paid', 'Pending', 'Overdue'
    receipt_no: Mapped[Optional[str]] = mapped_column(String(60), nullable=True, index=True)
    payment_mode: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)  # 'Online Payment', 'Cash', 'UPI', 'Cheque/DD', 'Bank Transfer'
    reference_no: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    reference_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    remarks: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    # Relationships
    tenant: Mapped["Tenant"] = relationship("Tenant")
    student: Mapped["Student"] = relationship("Student", back_populates="fee_records")
