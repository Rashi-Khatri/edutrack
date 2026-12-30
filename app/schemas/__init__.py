from app.schemas.common import MessageResponse, PaginationParams, PaginatedResponse
from app.schemas.tenant import TenantBase, TenantCreate, TenantUpdate, TenantResponse
from app.schemas.user import UserBase, UserCreate, UserUpdate, UserResponse, UserBrief
from app.schemas.auth import LoginRequest, TokenResponse, UserMeResponse, InstituteBranding
from app.schemas.academic import ClassCreate, ClassUpdate, ClassResponse, SubjectCreate, SubjectUpdate, SubjectResponse
from app.schemas.student import StudentCreate, StudentUpdate, StudentResponse
from app.schemas.chapter_test import ChapterTestCreate, ChapterTestUpdate, ChapterTestResponse
from app.schemas.mark import (
    MarkEntryItem,
    MarkBatchCreate,
    MarkUpdate,
    MarkResponse,
    ChapterTrendItem,
    SubjectTrendItem,
    StudentTrendsResponse,
)
from app.schemas.attendance import (
    AttendanceEntryItem,
    AttendanceBatchCreate,
    AttendanceUpdate,
    AttendanceResponse,
    StudentAttendanceStatsResponse,
    AttendanceBarItem,
    AttendanceDashboardAnalytics,
)
from app.schemas.notice import NoticeCreate, NoticeResponse
from app.schemas.fee import (
    FeeCreate,
    FeeUpdate,
    FeeResponse,
    MonthlyCollectionItem,
    FeeSummaryStats,
    FeeDashboardResponse,
)

__all__ = [
    "MessageResponse",
    "PaginationParams",
    "PaginatedResponse",
    "TenantBase",
    "TenantCreate",
    "TenantUpdate",
    "TenantResponse",
    "UserBase",
    "UserCreate",
    "UserUpdate",
    "UserResponse",
    "UserBrief",
    "LoginRequest",
    "TokenResponse",
    "UserMeResponse",
    "InstituteBranding",
    "ClassCreate",
    "ClassUpdate",
    "ClassResponse",
    "SubjectCreate",
    "SubjectUpdate",
    "SubjectResponse",
    "StudentCreate",
    "StudentUpdate",
    "StudentResponse",
    "ChapterTestCreate",
    "ChapterTestUpdate",
    "ChapterTestResponse",
    "MarkEntryItem",
    "MarkBatchCreate",
    "MarkUpdate",
    "MarkResponse",
    "ChapterTrendItem",
    "SubjectTrendItem",
    "StudentTrendsResponse",
    "AttendanceEntryItem",
    "AttendanceBatchCreate",
    "AttendanceUpdate",
    "AttendanceResponse",
    "StudentAttendanceStatsResponse",
    "AttendanceBarItem",
    "AttendanceDashboardAnalytics",
    "NoticeCreate",
    "NoticeResponse",
]
