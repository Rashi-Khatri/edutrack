import uuid
from datetime import date, datetime
from decimal import Decimal
from typing import List, Optional
from pydantic import BaseModel, ConfigDict, Field


class MarkEntryItem(BaseModel):
    student_id: uuid.UUID
    marks_obtained: Decimal = Field(..., ge=0, max_digits=5, decimal_places=2)
    remarks: Optional[str] = None


class MarkBatchCreate(BaseModel):
    test_id: uuid.UUID
    entries: List[MarkEntryItem]


class MarkUpdate(BaseModel):
    marks_obtained: Optional[Decimal] = Field(None, ge=0, max_digits=5, decimal_places=2)
    remarks: Optional[str] = None


class MarkResponse(BaseModel):
    id: uuid.UUID
    tenant_id: uuid.UUID
    test_id: uuid.UUID
    student_id: uuid.UUID
    marks_obtained: Decimal
    remarks: Optional[str] = None
    recorded_by_teacher_id: Optional[uuid.UUID] = None
    created_at: datetime
    updated_at: datetime

    # Enriched test & subject metadata
    subject_name: Optional[str] = None
    subject_code: Optional[str] = None
    test_title: Optional[str] = None
    chapters_covered: Optional[str] = None
    chapter_number: Optional[int] = None
    max_marks: Optional[Decimal] = None
    test_date: Optional[date] = None
    percentage: Optional[Decimal] = None

    model_config = ConfigDict(from_attributes=True)


class ChapterScoreDetail(BaseModel):
    mark_id: uuid.UUID
    test_id: uuid.UUID
    test_title: str
    chapter_number: Optional[int] = 1
    chapters_covered: Optional[str] = None
    test_date: date
    marks_obtained: Decimal
    max_marks: Decimal
    percentage: Decimal
    remarks: Optional[str] = None


class ChapterTrendItem(BaseModel):
    test_id: uuid.UUID
    test_title: str
    chapter_number: Optional[int] = 1
    chapters_covered: Optional[str] = None
    test_date: date
    marks_obtained: Decimal
    max_marks: Decimal
    percentage: Decimal
    delta_from_previous: Optional[Decimal] = None


class SubjectTrendItem(BaseModel):
    subject_id: uuid.UUID
    subject_name: str
    tests_count: int
    average_percentage: Decimal
    highest_percentage: Decimal
    lowest_percentage: Decimal
    trend_direction: str  # "UPWARD", "DECLINING", "STABLE", or "INSUFFICIENT_DATA"
    chapter_progression: List[ChapterTrendItem]


class StudentTrendsResponse(BaseModel):
    student_id: uuid.UUID
    overall_average_percentage: Decimal
    total_tests_taken: int
    subjects: List[SubjectTrendItem]
