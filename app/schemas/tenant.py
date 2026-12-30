import uuid
from datetime import datetime
from typing import Optional
from pydantic import BaseModel, ConfigDict, Field


class TenantBase(BaseModel):
    institute_name: str = Field(..., max_length=255, description="Name of school or institute")
    subdomain: str = Field(..., max_length=100, description="Unique subdomain or identifier code")
    logo_url: Optional[str] = Field(None, max_length=1024, description="White-label logo URL")
    address: Optional[str] = Field(None, max_length=500, description="Physical address of the institute")


class TenantCreate(TenantBase):
    pass


class TenantUpdate(BaseModel):
    institute_name: Optional[str] = Field(None, max_length=255)
    logo_url: Optional[str] = Field(None, max_length=1024)
    address: Optional[str] = Field(None, max_length=500)
    is_active: Optional[bool] = None


class TenantResponse(TenantBase):
    id: uuid.UUID
    is_active: bool
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)
