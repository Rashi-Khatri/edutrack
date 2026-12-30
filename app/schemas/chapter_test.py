import uuid
from datetime import date, datetime
from decimal import Decimal
from typing import Optional
from pydantic import BaseModel, ConfigDict, Field


class ChapterTestBase(BaseModel):
    class_id: uuid.UUID
    subject_id: uuid.UUID
    title: str = Field(..., max_length=255, description="e.g. Unit Test 1: Algebra & Polynomials")
    chapters_covered: Optional[str] = Field(None, description="Chapters covered, e.g. 'Ch 1, Ch 2, Ch 3' or '1, 2, 3'")
    chapter_number: Optional[int] = Field(default=1, ge=1, description="Chapter index (optional/default=1)")
    max_marks: Decimal = Field(default=Decimal("100.00"), gt=0, max_digits=5, decimal_places=2)
    test_date: date = Field(default_factory=date.today)


class ChapterTestCreate(ChapterTestBase):
    pass


class ChapterTestUpdate(BaseModel):
    title: Optional[str] = Field(None, max_length=255)
    chapters_covered: Optional[str] = Field(None, max_length=255)
    chapter_number: Optional[int] = Field(None, ge=1)
    max_marks: Optional[Decimal] = Field(None, gt=0, max_digits=5, decimal_places=2)
    test_date: Optional[date] = None


class ChapterTestResponse(ChapterTestBase):
    id: uuid.UUID
    tenant_id: uuid.UUID
    created_by_teacher_id: Optional[uuid.UUID] = None
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)
