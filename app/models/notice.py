import uuid
from datetime import datetime
from typing import Optional
from sqlalchemy import Boolean, DateTime, Index, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.models.base import TenantScopedBase, utc_now


class Notice(TenantScopedBase):
    """
    Notice & Announcement bulletin entity scoped to a tenant.
    Stores institutional announcements categorized by Exams, Events, Academics, General.
    """
    __tablename__ = "notices"
    __table_args__ = (
        Index("ix_notices_tenant_created", "tenant_id", "created_at"),
    )

    title: Mapped[str] = mapped_column(String(255), nullable=False)
    content: Mapped[str] = mapped_column(Text, nullable=False)
    category: Mapped[str] = mapped_column(String(50), nullable=False, default="General")
    is_important: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    created_by_name: Mapped[str] = mapped_column(String(255), nullable=False, default="Faculty")

    # Relationship to Tenant
    tenant: Mapped["Tenant"] = relationship("Tenant", back_populates="notices")
