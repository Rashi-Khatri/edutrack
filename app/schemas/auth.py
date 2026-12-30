import uuid
from typing import Optional
from pydantic import BaseModel, ConfigDict, EmailStr
from app.models.user import UserRole


class LoginRequest(BaseModel):
    subdomain: str
    email: EmailStr
    password: str


class InstituteBranding(BaseModel):
    id: uuid.UUID
    institute_name: str
    logo_url: Optional[str] = None
    subdomain: str
    address: Optional[str] = None

    model_config = ConfigDict(from_attributes=True)


class UserMeResponse(BaseModel):
    id: uuid.UUID
    email: str
    full_name: str
    role: UserRole
    student_id: Optional[uuid.UUID] = None
    institute: InstituteBranding

    # Direct top-level accessors as specified in requirements:
    # "must return their role along with their institute's institute_name and logo_url"
    institute_name: str
    logo_url: Optional[str] = None
    address: Optional[str] = None

    model_config = ConfigDict(from_attributes=True)


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserMeResponse
