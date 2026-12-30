from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from app.api.deps import get_db, require_roles
from app.api.v1.students import get_student_stats
from app.models.user import User, UserRole

router = APIRouter(prefix="/dashboard", tags=["Dashboard Analytics"])


@router.get("/stats")
async def get_dashboard_stats(
    current_user: User = Depends(require_roles(UserRole.ADMIN, UserRole.TEACHER)),
    db: AsyncSession = Depends(get_db),
):
    """
    Shared dashboard summary stats for Admin and Teacher portals.
    Returns active students, active teachers, gender demographics, and live average attendance.
    """
    return await get_student_stats(current_user=current_user, db=db)
