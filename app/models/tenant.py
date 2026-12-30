import uuid
from datetime import datetime
from typing import List, Optional
from sqlalchemy import Boolean, DateTime, String, Uuid
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.database import Base
from app.models.base import utc_now


class Tenant(Base):
    """
    Tenants table representing individual educational institutes.
    Provides white-label branding (institute_name, logo_url) and tenant routing (subdomain).
    """
    __tablename__ = "tenants"

    id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4
    )
    institute_name: Mapped[str] = mapped_column(String(255), nullable=False)
    subdomain: Mapped[str] = mapped_column(String(100), unique=True, index=True, nullable=False)
    logo_url: Mapped[Optional[str]] = mapped_column(String(1024), nullable=True)
    address: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=utc_now,
        nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=utc_now,
        onupdate=utc_now,
        nullable=False
    )

    # Relationships
    users: Mapped[List["User"]] = relationship(
        "User", back_populates="tenant", cascade="all, delete-orphan"
    )
    classes: Mapped[List["Class"]] = relationship(
        "Class", back_populates="tenant", cascade="all, delete-orphan"
    )
    subjects: Mapped[List["Subject"]] = relationship(
        "Subject", back_populates="tenant", cascade="all, delete-orphan"
    )
    students: Mapped[List["Student"]] = relationship(
        "Student", back_populates="tenant", cascade="all, delete-orphan"
    )
    notices: Mapped[List["Notice"]] = relationship(
        "Notice", back_populates="tenant", cascade="all, delete-orphan"
    )
