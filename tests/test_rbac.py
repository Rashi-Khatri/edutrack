import pytest
from httpx import AsyncClient


@pytest.mark.asyncio
async def test_admin_can_update_branding(client: AsyncClient, seed_data: dict):
    headers = seed_data["headers"]["t1_admin"]
    res = await client.patch(
        "/api/v1/tenants/current",
        headers=headers,
        json={"institute_name": "Springfield Academy of Sciences", "logo_url": "https://newlogo.png"},
    )
    assert res.status_code == 200
    data = res.json()
    assert data["institute_name"] == "Springfield Academy of Sciences"
    assert data["logo_url"] == "https://newlogo.png"


@pytest.mark.asyncio
async def test_teacher_blocked_from_updating_branding(client: AsyncClient, seed_data: dict):
    """Teacher cannot change institute settings (HTTP 403)."""
    headers = seed_data["headers"]["t1_teacher"]
    res = await client.patch(
        "/api/v1/tenants/current",
        headers=headers,
        json={"institute_name": "Hacked Name"},
    )
    assert res.status_code == 403


@pytest.mark.asyncio
async def test_teacher_blocked_from_creating_teachers(client: AsyncClient, seed_data: dict):
    """Teacher cannot add/remove other teachers (HTTP 403)."""
    headers = seed_data["headers"]["t1_teacher"]
    res = await client.post(
        "/api/v1/users/teachers",
        headers=headers,
        json={
            "email": "newteacher@springfield.edu",
            "password": "Password123!",
            "full_name": "New Teacher",
            "role": "TEACHER",
        },
    )
    assert res.status_code == 403


@pytest.mark.asyncio
async def test_admin_can_create_teacher_and_search(client: AsyncClient, seed_data: dict):
    """Admin can create teachers with contact and address, and search teachers."""
    headers = seed_data["headers"]["t1_admin"]
    res = await client.post(
        "/api/v1/users/teachers",
        headers=headers,
        json={
            "email": "dr.watson@springfield.edu",
            "password": "Password123!",
            "full_name": "Dr. John Watson",
            "role": "TEACHER",
            "contact_number": "+91 98765 43210",
            "residential_address": "221B Baker Street, Springfield",
        },
    )
    assert res.status_code == 201
    created = res.json()
    assert created["contact_number"] == "+91 98765 43210"
    assert created["residential_address"] == "221B Baker Street, Springfield"

    # Search by contact
    search_res = await client.get("/api/v1/users/teachers?search=98765", headers=headers)
    assert search_res.status_code == 200
    items = search_res.json()
    assert any(t["email"] == "dr.watson@springfield.edu" for t in items)


@pytest.mark.asyncio
async def test_student_blocked_from_listing_all_students(client: AsyncClient, seed_data: dict):
    """Student is strictly blocked from viewing student lists (HTTP 403)."""
    headers = seed_data["headers"]["t1_alice"]
    res = await client.get("/api/v1/students", headers=headers)
    assert res.status_code == 403


@pytest.mark.asyncio
async def test_student_blocked_from_viewing_other_student_profile(client: AsyncClient, seed_data: dict):
    """Alice is strictly blocked from viewing Bob's student record (HTTP 403)."""
    headers = seed_data["headers"]["t1_alice"]
    bob_id = str(seed_data["t1_bob"].id)

    res = await client.get(f"/api/v1/students/{bob_id}", headers=headers)
    assert res.status_code == 403
    assert "Students can only view their own personal records" in res.json()["detail"] or "Forbidden" in res.json()["detail"]


@pytest.mark.asyncio
async def test_student_blocked_from_creating_chapter_test(client: AsyncClient, seed_data: dict):
    """Student blocked from creating tests or editing data (HTTP 403)."""
    headers = seed_data["headers"]["t1_alice"]
    class_id = str(seed_data["t1_class"].id)
    math_id = str(seed_data["t1_math"].id)

    res = await client.post(
        "/api/v1/chapter-tests",
        headers=headers,
        json={
            "class_id": class_id,
            "subject_id": math_id,
            "title": "Unauthorized Test",
            "chapter_number": 99,
            "max_marks": 100,
            "test_date": "2026-03-01",
        },
    )
    assert res.status_code == 403


@pytest.mark.asyncio
async def test_student_blocked_from_batch_marks(client: AsyncClient, seed_data: dict):
    """Student blocked from entering or modifying marks (HTTP 403)."""
    headers = seed_data["headers"]["t1_alice"]
    alice_id = str(seed_data["t1_alice"].id)

    res = await client.post(
        "/api/v1/marks/batch",
        headers=headers,
        json={
            "test_id": str(seed_data["t1_math"].id),
            "entries": [{"student_id": alice_id, "marks_obtained": 100.0}],
        },
    )
    assert res.status_code == 403
