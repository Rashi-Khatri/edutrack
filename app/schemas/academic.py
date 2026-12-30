import uuid
from datetime import datetime
from typing import Optional
from pydantic import BaseModel, ConfigDict, Field


class ClassBase(BaseModel):
    name: str = Field(..., max_length=100, description="e.g. Grade 10")
    section: str = Field(..., max_length=50, description="e.g. A")
    academic_year: str = Field(..., max_length=20, description="e.g. 2026-2027")


class ClassCreate(ClassBase):
    pass


class ClassUpdate(BaseModel):
    name: Optional[str] = Field(None, max_length=100)
    section: Optional[str] = Field(None, max_length=50)
    academic_year: Optional[str] = Field(None, max_length=20)


class ClassResponse(ClassBase):
    id: uuid.UUID
    tenant_id: uuid.UUID
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class SubjectBase(BaseModel):
    class_id: uuid.UUID
    name: str = Field(..., max_length=100, description="e.g. Mathematics")
    code: Optional[str] = Field(None, max_length=50, description="e.g. MATH-10")


class SubjectCreate(SubjectBase):
    pass


class SubjectUpdate(BaseModel):
    name: Optional[str] = Field(None, max_length=100)
    code: Optional[str] = Field(None, max_length=50)


class SubjectResponse(SubjectBase):
    id: uuid.UUID
    tenant_id: uuid.UUID
    code: str
    tests_count: Optional[int] = 0
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)
