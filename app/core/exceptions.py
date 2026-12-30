from typing import Any, Optional
from fastapi import HTTPException, status


class TenantNotFoundException(HTTPException):
    def __init__(self, detail: str = "Institute/Tenant not found or inactive"):
        super().__init__(status_code=status.HTTP_404_NOT_FOUND, detail=detail)


class InvalidCredentialsException(HTTPException):
    def __init__(self, detail: str = "Incorrect email, password, or tenant subdomain"):
        super().__init__(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=detail,
            headers={"WWW-Authenticate": "Bearer"},
        )


class PermissionDeniedException(HTTPException):
    def __init__(self, detail: str = "Operation not permitted for current user role"):
        super().__init__(status_code=status.HTTP_403_FORBIDDEN, detail=detail)


class StudentSelfAccessViolationException(HTTPException):
    def __init__(self, detail: str = "Students are strictly prohibited from viewing or modifying other records"):
        super().__init__(status_code=status.HTTP_403_FORBIDDEN, detail=detail)


class ResourceNotFoundException(HTTPException):
    def __init__(self, resource: str = "Resource", identifier: Optional[Any] = None):
        msg = f"{resource} not found" if identifier is None else f"{resource} with id '{identifier}' not found"
        super().__init__(status_code=status.HTTP_404_NOT_FOUND, detail=msg)
