import uuid
from decimal import Decimal
from typing import Optional
from sqlalchemy import ForeignKey, Index, Numeric, Text, UniqueConstraint, Uuid
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.models.base import TenantScopedBase


class Mark(TenantScopedBase):
    """
    Score obtained by a student in a specific chapter test.
    """
    __tablename__ = "marks"
    __table_args__ = (
        UniqueConstraint("tenant_id", "test_id", "student_id", name="uq_marks_tenant_test_student"),
        # Composite index on (tenant_id, student_id) for rapid student report/trends retrieval
        Index("ix_marks_composite_tenant_student", "tenant_id", "student_id"),
        Index("ix_marks_composite_tenant_test", "tenant_id", "test_id"),
    )

    test_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("chapter_tests.id", ondelete="CASCADE"),
        nullable=False,
        index=True
    )
    student_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("students.id", ondelete="CASCADE"),
        nullable=False,
        index=True
    )
    marks_obtained: Mapped[Decimal] = mapped_column(Numeric(5, 2), nullable=False)
    remarks: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    recorded_by_teacher_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True
    )

    # Relationships
    test: Mapped["ChapterTest"] = relationship("ChapterTest", back_populates="marks")
    student: Mapped["Student"] = relationship("Student", back_populates="marks")
