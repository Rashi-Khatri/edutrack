import uuid
from typing import List
from sqlalchemy import ForeignKey, Index, String, UniqueConstraint, Uuid
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.models.base import TenantScopedBase


class Class(TenantScopedBase):
    """
    Class/Batch entity within an institute (e.g., Grade 10 - Section A).
    """
    __tablename__ = "classes"
    __table_args__ = (
        UniqueConstraint("tenant_id", "name", "section", "academic_year", name="uq_class_tenant_details"),
        Index("ix_classes_composite_tenant_id", "tenant_id", "id"),
    )

    name: Mapped[str] = mapped_column(String(100), nullable=False)
    section: Mapped[str] = mapped_column(String(50), nullable=False)
    academic_year: Mapped[str] = mapped_column(String(20), nullable=False)

    # Relationships
    tenant: Mapped["Tenant"] = relationship("Tenant", back_populates="classes")
    subjects: Mapped[List["Subject"]] = relationship(
        "Subject", back_populates="class_", cascade="all, delete-orphan"
    )
    students: Mapped[List["Student"]] = relationship(
        "Student", back_populates="class_", cascade="all, delete-orphan"
    )


class Subject(TenantScopedBase):
    """
    Subject taught in a specific class (e.g., Mathematics, Physics).
    """
    __tablename__ = "subjects"
    __table_args__ = (
        UniqueConstraint("tenant_id", "class_id", "code", name="uq_subjects_tenant_class_code"),
        # Composite index on (tenant_id, class_id) for rapid queries
        Index("ix_subjects_composite_tenant_class", "tenant_id", "class_id"),
    )

    class_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("classes.id", ondelete="CASCADE"),
        nullable=False,
        index=True
    )
    name: Mapped[str] = mapped_column(String(100), nullable=False)
    code: Mapped[str] = mapped_column(String(50), nullable=False)

    # Relationships
    tenant: Mapped["Tenant"] = relationship("Tenant", back_populates="subjects")
    class_: Mapped["Class"] = relationship("Class", back_populates="subjects")
    chapter_tests: Mapped[List["ChapterTest"]] = relationship(
        "ChapterTest", back_populates="subject", cascade="all, delete-orphan"
    )
