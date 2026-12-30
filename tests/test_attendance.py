import pytest
from httpx import AsyncClient


@pytest.mark.asyncio
async def test_teacher_batch_mark_attendance(client: AsyncClient, seed_data: dict):
    teacher_headers = seed_data["headers"]["t1_teacher"]
    class_id = str(seed_data["t1_class"].id)
    alice_id = str(seed_data["t1_alice"].id)
    bob_id = str(seed_data["t1_bob"].id)

    res = await client.post(
        "/api/v1/attendance/batch",
        headers=teacher_headers,
        json={
            "class_id": class_id,
            "date": "2026-03-05",
            "entries": [
                {"student_id": alice_id, "status": "PRESENT"},
                {"student_id": bob_id, "status": "ABSENT", "remarks": "Family emergency"},
            ],
        },
    )
    assert res.status_code == 201
    assert len(res.json()) == 2

    # Query class attendance by date
    res_get = await client.get(
        f"/api/v1/attendance/class/{class_id}?date=2026-03-05",
        headers=teacher_headers,
    )
    assert res_get.status_code == 200
    assert len(res_get.json()) == 2


@pytest.mark.asyncio
async def test_student_can_view_own_attendance_stats(client: AsyncClient, seed_data: dict):
    alice_headers = seed_data["headers"]["t1_alice"]
    alice_id = str(seed_data["t1_alice"].id)

    # 1. Via /attendance/my-attendance
    res_my = await client.get("/api/v1/attendance/my-attendance", headers=alice_headers)
    assert res_my.status_code == 200
    stats = res_my.json()
    assert stats["student_id"] == alice_id
    assert stats["total_days"] >= 2
    assert "attendance_percentage" in stats

    # 2. Via /attendance/student/{alice_id}
    res_id = await client.get(f"/api/v1/attendance/student/{alice_id}", headers=alice_headers)
    assert res_id.status_code == 200


@pytest.mark.asyncio
async def test_student_blocked_from_other_student_attendance(client: AsyncClient, seed_data: dict):
    alice_headers = seed_data["headers"]["t1_alice"]
    bob_id = str(seed_data["t1_bob"].id)

    res = await client.get(f"/api/v1/attendance/student/{bob_id}", headers=alice_headers)
    assert res.status_code == 403


@pytest.mark.asyncio
async def test_admin_and_teacher_can_fetch_attendance_analytics(client: AsyncClient, seed_data: dict):
    admin_headers = seed_data["headers"]["t1_admin"]
    teacher_headers = seed_data["headers"]["t1_teacher"]
    class_id = str(seed_data["t1_class"].id)

    # 1. Admin weekly analytics across all classes
    res_admin = await client.get("/api/v1/attendance/analytics?timeframe=weekly", headers=admin_headers)
    assert res_admin.status_code == 200
    data = res_admin.json()
    assert data["timeframe"] == "weekly"
    assert len(data["chart_data"]) == 5
    assert "overall_attendance_rate" in data
    assert "total_students" in data
    for bar in data["chart_data"]:
        assert "day" in bar
        assert "present" in bar
        assert "absent" in bar
        assert "total" in bar
        assert "percentage" in bar

    # 2. Filter strictly by class_id
    res_class = await client.get(f"/api/v1/attendance/analytics?timeframe=weekly&class_id={class_id}", headers=admin_headers)
    assert res_class.status_code == 200
    class_data = res_class.json()
    assert class_data["total_students"] >= 1

    # 3. Monthly analytics
    res_monthly = await client.get("/api/v1/attendance/analytics?timeframe=monthly", headers=teacher_headers)
    assert res_monthly.status_code == 200
    monthly_data = res_monthly.json()
    assert monthly_data["timeframe"] == "monthly"
    assert len(monthly_data["chart_data"]) == 4

    # 4. Grade filter
    res_grade = await client.get("/api/v1/attendance/analytics?timeframe=weekly&grade_name=Grade%2010", headers=admin_headers)
    assert res_grade.status_code == 200
    grade_data = res_grade.json()
    assert grade_data["filter_label"] == "Grade 10"


@pytest.mark.asyncio
async def test_student_blocked_from_attendance_analytics(client: AsyncClient, seed_data: dict):
    alice_headers = seed_data["headers"]["t1_alice"]
    res = await client.get("/api/v1/attendance/analytics", headers=alice_headers)
    assert res.status_code == 403
