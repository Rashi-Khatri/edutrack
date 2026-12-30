import asyncio
import os
import sys
import uuid
from datetime import date
from decimal import Decimal
from typing import AsyncGenerator, Dict

# Ensure project root is in sys.path
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

import pytest
import pytest_asyncio
from httpx import ASGITransport, AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.pool import StaticPool

from app.api.deps import get_db
from app.core.security import create_access_token, hash_password
from app.database import Base
from app.main import app
from app.models.academic import Class, Subject
from app.models.attendance import Attendance, AttendanceStatus
from app.models.chapter_test import ChapterTest
from app.models.mark import Mark
from app.models.student import Student
from app.models.tenant import Tenant
from app.models.user import User, UserRole

# Isolated in-memory database using StaticPool
TEST_DATABASE_URL = "sqlite+aiosqlite:///:memory:"

test_engine = create_async_engine(
    TEST_DATABASE_URL,
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)

TestSessionLocal = async_sessionmaker(
    bind=test_engine,
    class_=AsyncSession,
    expire_on_commit=False,
    autocommit=False,
    autoflush=False,
)


@pytest_asyncio.fixture
async def db_session() -> AsyncGenerator[AsyncSession, None]:
    """Ensures each test has a fresh schema and isolated state."""
    async with test_engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    async with TestSessionLocal() as session:
        yield session
        await session.rollback()

    async with test_engine.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)


@pytest_asyncio.fixture
async def client(db_session: AsyncSession) -> AsyncGenerator[AsyncClient, None]:
    async def override_get_db() -> AsyncGenerator[AsyncSession, None]:
        yield db_session

    app.dependency_overrides[get_db] = override_get_db
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as ac:
        yield ac
    app.dependency_overrides.clear()


@pytest_asyncio.fixture
async def seed_data(db_session: AsyncSession) -> Dict:
    """
    Seeds two tenants to verify multi-tenant isolation:
    - Tenant 1: Springfield Academy (Admin, Teacher, Alice Student, Bob Student)
    - Tenant 2: Riverdale High (Admin, Teacher, Charlie Student)
    """
    # 1. Tenant 1
    t1 = Tenant(
        institute_name="Springfield Academy",
        subdomain="springfield",
        logo_url="https://cdn.example.com/springfield.png",
        is_active=True,
    )
    # 2. Tenant 2
    t2 = Tenant(
        institute_name="Riverdale High",
        subdomain="riverdale",
        logo_url="https://cdn.example.com/riverdale.png",
        is_active=True,
    )
    db_session.add_all([t1, t2])
    await db_session.flush()

    # Users for Tenant 1
    t1_admin = User(
        tenant_id=t1.id,
        email="admin@springfield.edu",
        hashed_password=hash_password("AdminPass123!"),
        full_name="Springfield Admin",
        role=UserRole.ADMIN,
    )
    t1_teacher = User(
        tenant_id=t1.id,
        email="teacher@springfield.edu",
        hashed_password=hash_password("TeacherPass123!"),
        full_name="Mrs. Krabappel",
        role=UserRole.TEACHER,
    )
    t1_alice_user = User(
        tenant_id=t1.id,
        email="alice@springfield.edu",
        hashed_password=hash_password("StudentPass123!"),
        full_name="Alice Simpson",
        role=UserRole.STUDENT,
    )
    t1_bob_user = User(
        tenant_id=t1.id,
        email="bob@springfield.edu",
        hashed_password=hash_password("StudentPass123!"),
        full_name="Bob Flanders",
        role=UserRole.STUDENT,
    )

    # Users for Tenant 2
    t2_admin = User(
        tenant_id=t2.id,
        email="admin@riverdale.edu",
        hashed_password=hash_password("RiverdalePass123!"),
        full_name="Riverdale Admin",
        role=UserRole.ADMIN,
    )
    t2_charlie_user = User(
        tenant_id=t2.id,
        email="charlie@riverdale.edu",
        hashed_password=hash_password("CharliePass123!"),
        full_name="Charlie Brown",
        role=UserRole.STUDENT,
    )

    db_session.add_all([t1_admin, t1_teacher, t1_alice_user, t1_bob_user, t2_admin, t2_charlie_user])
    await db_session.flush()

    # Classes & Subjects for Tenant 1
    t1_class = Class(
        tenant_id=t1.id,
        name="Grade 10",
        section="A",
        academic_year="2026-2027",
    )
    db_session.add(t1_class)
    await db_session.flush()

    t1_math = Subject(tenant_id=t1.id, class_id=t1_class.id, name="Mathematics", code="MATH-10")
    t1_science = Subject(tenant_id=t1.id, class_id=t1_class.id, name="Science", code="SCI-10")
    db_session.add_all([t1_math, t1_science])
    await db_session.flush()

    # Students for Tenant 1
    t1_alice = Student(
        tenant_id=t1.id,
        user_id=t1_alice_user.id,
        class_id=t1_class.id,
        admission_number="SPR-001",
        roll_number="101",
        gender="Female",
        father_name="Homer Simpson",
        father_contact="+1-555-0101",
        mother_name="Marge Simpson",
        mother_contact="+1-555-0102",
        enrollment_date=date(2026, 1, 1),
    )
    t1_bob = Student(
        tenant_id=t1.id,
        user_id=t1_bob_user.id,
        class_id=t1_class.id,
        admission_number="SPR-002",
        roll_number="102",
        gender="Male",
        father_name="Ned Flanders",
        father_contact="+1-555-0103",
        mother_name="Maude Flanders",
        mother_contact="+1-555-0104",
        enrollment_date=date(2026, 1, 1),
    )

    # Class & Student for Tenant 2
    t2_class = Class(
        tenant_id=t2.id,
        name="Grade 11",
        section="B",
        academic_year="2026-2027",
    )
    db_session.add(t2_class)
    await db_session.flush()

    t2_charlie = Student(
        tenant_id=t2.id,
        user_id=t2_charlie_user.id,
        class_id=t2_class.id,
        admission_number="RIV-001",
        roll_number="201",
        enrollment_date=date(2026, 1, 1),
    )

    db_session.add_all([t1_alice, t1_bob, t2_charlie])
    await db_session.flush()

    # Chapter Tests & Marks for Tenant 1
    test1 = ChapterTest(
        tenant_id=t1.id,
        class_id=t1_class.id,
        subject_id=t1_math.id,
        created_by_teacher_id=t1_teacher.id,
        title="Chapter 1: Algebra",
        chapter_number=1,
        max_marks=Decimal("100.00"),
        test_date=date(2026, 2, 1),
    )
    test2 = ChapterTest(
        tenant_id=t1.id,
        class_id=t1_class.id,
        subject_id=t1_math.id,
        created_by_teacher_id=t1_teacher.id,
        title="Chapter 2: Geometry",
        chapter_number=2,
        max_marks=Decimal("100.00"),
        test_date=date(2026, 2, 15),
    )
    db_session.add_all([test1, test2])
    await db_session.flush()

    # Alice Marks: 70 -> 90 (Upward trend)
    mark1 = Mark(
        tenant_id=t1.id,
        test_id=test1.id,
        student_id=t1_alice.id,
        marks_obtained=Decimal("70.00"),
        recorded_by_teacher_id=t1_teacher.id,
    )
    mark2 = Mark(
        tenant_id=t1.id,
        test_id=test2.id,
        student_id=t1_alice.id,
        marks_obtained=Decimal("90.00"),
        recorded_by_teacher_id=t1_teacher.id,
    )

    # Attendance for Alice
    att1 = Attendance(
        tenant_id=t1.id,
        student_id=t1_alice.id,
        class_id=t1_class.id,
        date=date(2026, 2, 1),
        status=AttendanceStatus.PRESENT,
        marked_by_user_id=t1_teacher.id,
    )
    att2 = Attendance(
        tenant_id=t1.id,
        student_id=t1_alice.id,
        class_id=t1_class.id,
        date=date(2026, 2, 2),
        status=AttendanceStatus.LATE,
        marked_by_user_id=t1_teacher.id,
    )

    db_session.add_all([mark1, mark2, att1, att2])
    await db_session.commit()

    # Pre-generate JWT tokens
    t1_admin_token = create_access_token(user_id=t1_admin.id, tenant_id=t1.id, role="ADMIN")
    t1_teacher_token = create_access_token(user_id=t1_teacher.id, tenant_id=t1.id, role="TEACHER")
    t1_alice_token = create_access_token(user_id=t1_alice_user.id, tenant_id=t1.id, role="STUDENT", student_id=t1_alice.id)
    t1_bob_token = create_access_token(user_id=t1_bob_user.id, tenant_id=t1.id, role="STUDENT", student_id=t1_bob.id)
    t2_admin_token = create_access_token(user_id=t2_admin.id, tenant_id=t2.id, role="ADMIN")

    return {
        "t1": t1,
        "t2": t2,
        "t1_class": t1_class,
        "t1_math": t1_math,
        "t1_teacher": t1_teacher,
        "t1_alice": t1_alice,
        "t1_bob": t1_bob,
        "t2_charlie": t2_charlie,
        "tokens": {
            "t1_admin": t1_admin_token,
            "t1_teacher": t1_teacher_token,
            "t1_alice": t1_alice_token,
            "t1_bob": t1_bob_token,
            "t2_admin": t2_admin_token,
        },
        "headers": {
            "t1_admin": {"Authorization": f"Bearer {t1_admin_token}"},
            "t1_teacher": {"Authorization": f"Bearer {t1_teacher_token}"},
            "t1_alice": {"Authorization": f"Bearer {t1_alice_token}"},
            "t1_bob": {"Authorization": f"Bearer {t1_bob_token}"},
            "t2_admin": {"Authorization": f"Bearer {t2_admin_token}"},
        }
    }
