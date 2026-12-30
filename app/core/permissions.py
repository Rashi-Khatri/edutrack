import uuid
from typing import Sequence
from fastapi import HTTPException, status
from app.core.exceptions import PermissionDeniedException, StudentSelfAccessViolationException
from app.models.user import User, UserRole


def check_roles(user: User, allowed_roles: Sequence[UserRole]) -> None:
    """Enforce that the authenticated user possesses one of the allowed roles."""
    if user.role not in allowed_roles:
        raise PermissionDeniedException(
            f"Role '{user.role.value}' is not authorized to access this resource. Allowed: {[r.value for r in allowed_roles]}"
        )


def enforce_student_self_access(user: User, target_student_id: uuid.UUID) -> None:
    """
    Strictly verifies that if current user is a STUDENT, they are ONLY accessing their own student_id.
    Teachers and Admins bypass self-access check (as long as within the same tenant).
    """
    if user.role == UserRole.STUDENT:
        if not user.student_profile or user.student_profile.id != target_student_id:
            raise StudentSelfAccessViolationException(
                "Access denied: Students can only view their own personal records."
            )
