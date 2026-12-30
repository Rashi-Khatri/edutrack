import uuid
from datetime import date, datetime
from decimal import Decimal
from typing import List, Optional
from pydantic import BaseModel, ConfigDict, Field
from app.schemas.academic import ClassResponse
from app.schemas.user import UserBrief


class StudentFeeBrief(BaseModel):
    id: uuid.UUID
    admission_number: str
    roll_number: str
    class_id: uuid.UUID
    user: Optional[UserBrief] = None
    class_: Optional[ClassResponse] = None

    model_config = ConfigDict(from_attributes=True)


class FeeCreate(BaseModel):
    student_id: uuid.UUID
    session: str = Field(default="2026-2027", max_length=20)
    due_date: date
    paid_date: Optional[date] = None
    tuition_fee: Decimal = Field(default=Decimal("0.00"), ge=0)
    miscellaneous_fee: Decimal = Field(default=Decimal("0.00"), ge=0)
    total_amount: Optional[Decimal] = Field(default=None, ge=0)
    status: str = Field(default="Pending", max_length=30)
    receipt_no: Optional[str] = Field(default=None, max_length=60)
    payment_mode: Optional[str] = Field(default=None, max_length=50)
    reference_no: Optional[str] = Field(default=None, max_length=100)
    reference_date: Optional[date] = None
    remarks: Optional[str] = None


class FeeUpdate(BaseModel):
    session: Optional[str] = Field(default=None, max_length=20)
    due_date: Optional[date] = None
    paid_date: Optional[date] = None
    tuition_fee: Optional[Decimal] = Field(default=None, ge=0)
    miscellaneous_fee: Optional[Decimal] = Field(default=None, ge=0)
    total_amount: Optional[Decimal] = Field(default=None, ge=0)
    status: Optional[str] = Field(default=None, max_length=30)
    receipt_no: Optional[str] = Field(default=None, max_length=60)
    payment_mode: Optional[str] = Field(default=None, max_length=50)
    reference_no: Optional[str] = Field(default=None, max_length=100)
    reference_date: Optional[date] = None
    remarks: Optional[str] = None


class FeeResponse(BaseModel):
    id: uuid.UUID
    tenant_id: uuid.UUID
    student_id: uuid.UUID
    session: str
    due_date: date
    paid_date: Optional[date] = None
    tuition_fee: Decimal
    miscellaneous_fee: Decimal
    total_amount: Decimal
    status: str
    receipt_no: Optional[str] = None
    payment_mode: Optional[str] = None
    reference_no: Optional[str] = None
    reference_date: Optional[date] = None
    remarks: Optional[str] = None
    created_at: datetime
    updated_at: datetime
    student: Optional[StudentFeeBrief] = None

    model_config = ConfigDict(from_attributes=True)


class MonthlyCollectionItem(BaseModel):
    month: str
    amount: float
    count: int = 0


class FeeSummaryStats(BaseModel):
    total_amount: float = 0.0
    total_tuition: float = 0.0
    total_miscellaneous: float = 0.0
    paid_amount: float = 0.0
    pending_amount: float = 0.0
    overdue_amount: float = 0.0
    monthly_trend: List[MonthlyCollectionItem] = []


class FeeDashboardResponse(BaseModel):
    items: List[FeeResponse]
    total: int
    page: int
    page_size: int
    pages: int
    stats: FeeSummaryStats

    model_config = ConfigDict(from_attributes=True)
