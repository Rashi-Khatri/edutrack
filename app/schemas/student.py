import uuid
from datetime import date, datetime
from typing import Optional
from pydantic import BaseModel, ConfigDict, EmailStr, Field, computed_field, model_validator
from app.schemas.academic import ClassResponse
from app.schemas.user import UserBrief


class StudentCreate(BaseModel):
    # Student specific fields
    class_id: Optional[uuid.UUID] = None
    class_name: Optional[str] = Field(None, max_length=100)
    section: Optional[str] = Field(None, max_length=50)
    session: Optional[str] = Field(None, max_length=20)
    academic_year: Optional[str] = Field(None, max_length=20)
    admission_number: str = Field(..., max_length=100)
    roll_number: str = Field(..., max_length=50)
    admission_date: Optional[date] = Field(default_factory=date.today)
    date_of_birth: Optional[date] = None
    gender: Optional[str] = Field(None, max_length=20)
    father_name: Optional[str] = Field(None, max_length=255)
    father_contact: Optional[str] = Field(None, max_length=50)
    mother_name: Optional[str] = Field(None, max_length=255)
    mother_contact: Optional[str] = Field(None, max_length=50)
    address: Optional[str] = None
    enrollment_date: date = Field(default_factory=date.today)

    # Linked user login account details
    email: EmailStr
    full_name: str = Field(..., min_length=2, max_length=255)
    password: str = Field(..., min_length=6, max_length=128)


class StudentUpdate(BaseModel):
    class_id: Optional[uuid.UUID] = None
    class_name: Optional[str] = Field(None, max_length=100)
    section: Optional[str] = Field(None, max_length=50)
    session: Optional[str] = Field(None, max_length=20)
    academic_year: Optional[str] = Field(None, max_length=20)
    admission_number: Optional[str] = Field(None, max_length=100)
    roll_number: Optional[str] = Field(None, max_length=50)
    full_name: Optional[str] = Field(None, min_length=2, max_length=255)
    email: Optional[EmailStr] = None
    admission_date: Optional[date] = None
    date_of_birth: Optional[date] = None
    gender: Optional[str] = Field(None, max_length=20)
    father_name: Optional[str] = Field(None, max_length=255)
    father_contact: Optional[str] = Field(None, max_length=50)
    mother_name: Optional[str] = Field(None, max_length=255)
    mother_contact: Optional[str] = Field(None, max_length=50)
    address: Optional[str] = None
    status: Optional[str] = Field(None, max_length=30)
    withdrawal_date: Optional[date] = None
    withdrawal_reason: Optional[str] = None


class StudentResponse(BaseModel):
    id: uuid.UUID
    tenant_id: uuid.UUID
    user_id: uuid.UUID
    class_id: uuid.UUID
    admission_number: str
    roll_number: str
    admission_date: Optional[date] = None
    date_of_birth: Optional[date] = None
    gender: Optional[str] = None
    father_name: Optional[str] = None
    father_contact: Optional[str] = None
    mother_name: Optional[str] = None
    mother_contact: Optional[str] = None
    address: Optional[str] = None
    enrollment_date: date
    status: str = "Active"
    withdrawal_date: Optional[date] = None
    withdrawal_reason: Optional[str] = None
    created_at: datetime
    updated_at: datetime

    # Nested user information
    user: Optional[UserBrief] = None
    class_: Optional[ClassResponse] = None

    @model_validator(mode="before")
    @classmethod
    def set_fallback_admission_date(cls, data):
        # Fallback admission_date to enrollment_date if admission_date is None
        if hasattr(data, "admission_date") and getattr(data, "admission_date", None) is None:
            enrollment = getattr(data, "enrollment_date", None)
            if enrollment:
                try:
                    data.admission_date = enrollment
                except Exception:
                    pass
        elif isinstance(data, dict) and data.get("admission_date") is None and data.get("enrollment_date"):
            data["admission_date"] = data["enrollment_date"]
        return data

    @computed_field
    @property
    def full_name(self) -> str:
        return self.user.full_name if self.user else ""

    model_config = ConfigDict(from_attributes=True)
