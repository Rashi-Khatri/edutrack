import uuid
from datetime import datetime
from typing import Optional
from pydantic import BaseModel, ConfigDict, Field


class NoticeCreate(BaseModel):
    title: str = Field(..., min_length=1, max_length=255, description="Headline or title of the notice")
    content: str = Field(..., min_length=1, description="Full description or message body")
    category: str = Field(default="General", description="Category: Exams, Events, Academics, General")
    is_important: bool = Field(default=False, description="Whether to flag and pin this notice as Important")


class NoticeResponse(BaseModel):
    id: uuid.UUID
    tenant_id: uuid.UUID
    title: str
    content: str
    category: str
    is_important: bool
    created_by_name: str
    created_at: datetime
    updated_at: Optional[datetime] = None

    model_config = ConfigDict(from_attributes=True)
