from fastapi import APIRouter
from app.api.v1.auth import router as auth_router
from app.api.v1.tenants import router as tenants_router
from app.api.v1.users import router as users_router
from app.api.v1.academics import router as academics_router
from app.api.v1.students import router as students_router
from app.api.v1.chapter_tests import router as chapter_tests_router
from app.api.v1.marks import router as marks_router
from app.api.v1.attendance import router as attendance_router
from app.api.v1.notices import router as notices_router
from app.api.v1.dashboard import router as dashboard_router
from app.api.v1.fees import router as fees_router

api_router = APIRouter()

api_router.include_router(auth_router)
api_router.include_router(tenants_router)
api_router.include_router(users_router)
api_router.include_router(academics_router)
api_router.include_router(students_router)
api_router.include_router(chapter_tests_router)
api_router.include_router(marks_router)
api_router.include_router(attendance_router)
api_router.include_router(notices_router)
api_router.include_router(dashboard_router)
api_router.include_router(fees_router)
