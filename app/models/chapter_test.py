import uuid
from datetime import date
from decimal import Decimal
from typing import List, Optional
from sqlalchemy import Date, ForeignKey, Index, Integer, Numeric, String, Uuid
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.models.base import TenantScopedBase


class ChapterTest(TenantScopedBase):
    """
    Chapter test conducted for a specific subject in a class.
    """
    __tablename__ = "chapter_tests"
    __table_args__ = (
        Index("ix_tests_composite_tenant_class", "tenant_id", "class_id"),
        Index("ix_tests_composite_tenant_subject", "tenant_id", "subject_id"),
    )

    class_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("classes.id", ondelete="CASCADE"),
        nullable=False,
        index=True
    )
    subject_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("subjects.id", ondelete="CASCADE"),
        nullable=False,
        index=True
    )
    created_by_teacher_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True
    )
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    chapter_number: Mapped[Optional[int]] = mapped_column(Integer, nullable=True, default=1)
    chapters_covered: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    max_marks: Mapped[Decimal] = mapped_column(Numeric(5, 2), nullable=False, default=100.00)
    test_date: Mapped[date] = mapped_column(Date, nullable=False, default=date.today)

    # Relationships
    class_: Mapped["Class"] = relationship("Class")
    subject: Mapped["Subject"] = relationship("Subject", back_populates="chapter_tests")
    marks: Mapped[List["Mark"]] = relationship(
        "Mark", back_populates="test", cascade="all, delete-orphan"
    )
