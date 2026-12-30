import pytest
from httpx import AsyncClient


@pytest.mark.asyncio
async def test_admin_and_teacher_can_publish_notice(client: AsyncClient, seed_data: dict):
    admin_headers = seed_data["headers"]["t1_admin"]
    teacher_headers = seed_data["headers"]["t1_teacher"]

    # 1. Admin creates notice
    res_admin = await client.post(
        "/api/v1/notices",
        headers=admin_headers,
        json={
            "title": "Semester Examination Timetable",
            "content": "Final exams will begin on April 15. All lab records must be verified.",
            "category": "Exams",
            "is_important": True,
        },
    )
    assert res_admin.status_code == 201
    notice_data = res_admin.json()
    assert notice_data["title"] == "Semester Examination Timetable"
    assert notice_data["category"] == "Exams"
    assert notice_data["is_important"] is True
    assert "id" in notice_data

    # 2. Teacher creates notice
    res_teacher = await client.post(
        "/api/v1/notices",
        headers=teacher_headers,
        json={
            "title": "Annual Science & Tech Fair",
            "content": "Submit project synopses by next Friday to the physics lab coordinator.",
            "category": "Events",
            "is_important": False,
        },
    )
    assert res_teacher.status_code == 201
    assert res_teacher.json()["category"] == "Events"
    assert res_teacher.json()["is_important"] is False


@pytest.mark.asyncio
async def test_student_blocked_from_publishing_notice(client: AsyncClient, seed_data: dict):
    alice_headers = seed_data["headers"]["t1_alice"]

    res = await client.post(
        "/api/v1/notices",
        headers=alice_headers,
        json={
            "title": "Unauthorized Student Post",
            "content": "Trying to publish as student.",
            "category": "General",
            "is_important": False,
        },
    )
    # Students are strictly blocked from publishing notices
    assert res.status_code == 403


@pytest.mark.asyncio
async def test_all_roles_can_read_and_filter_notices(client: AsyncClient, seed_data: dict):
    admin_headers = seed_data["headers"]["t1_admin"]
    alice_headers = seed_data["headers"]["t1_alice"]

    # Create 2 notices
    await client.post(
        "/api/v1/notices",
        headers=admin_headers,
        json={
            "title": "Math Olympiad Qualifiers",
            "content": "Details on hall tickets and schedule.",
            "category": "Academics",
            "is_important": True,
        },
    )
    await client.post(
        "/api/v1/notices",
        headers=admin_headers,
        json={
            "title": "Holiday Announcement",
            "content": "Campus will remain closed on Monday for national holiday.",
            "category": "General",
            "is_important": False,
        },
    )

    # Student reads all notices
    res_student = await client.get("/api/v1/notices", headers=alice_headers)
    assert res_student.status_code == 200
    all_notices = res_student.json()
    assert len(all_notices) >= 2

    # Filter by category
    res_filtered = await client.get("/api/v1/notices?category=Academics", headers=alice_headers)
    assert res_filtered.status_code == 200
    filtered_notices = res_filtered.json()
    assert all(n["category"].lower() == "academics" for n in filtered_notices)


@pytest.mark.asyncio
async def test_delete_notice_permissions_and_tenant_isolation(client: AsyncClient, seed_data: dict):
    admin_headers = seed_data["headers"]["t1_admin"]
    teacher_headers = seed_data["headers"]["t1_teacher"]
    alice_headers = seed_data["headers"]["t1_alice"]
    t2_admin_headers = seed_data["headers"]["t2_admin"]

    # 1. Admin creates notice in Tenant 1
    create_res = await client.post(
        "/api/v1/notices",
        headers=admin_headers,
        json={
            "title": "Robotics Club Meeting",
            "content": "Meeting in room 302 at 4 PM.",
            "category": "Events",
            "is_important": False,
        },
    )
    notice_id = create_res.json()["id"]

    # 2. Student attempts to delete -> HTTP 403 Forbidden
    del_student = await client.delete(f"/api/v1/notices/{notice_id}", headers=alice_headers)
    assert del_student.status_code == 403

    # 3. Tenant 2 Admin attempts to delete Tenant 1's notice -> HTTP 404 (isolated)
    del_t2 = await client.delete(f"/api/v1/notices/{notice_id}", headers=t2_admin_headers)
    assert del_t2.status_code == 404

    # 4. Teacher in Tenant 1 deletes notice -> HTTP 200 OK
    del_teacher = await client.delete(f"/api/v1/notices/{notice_id}", headers=teacher_headers)
    assert del_teacher.status_code == 200

    # 5. Verify deleted from list
    res_list = await client.get("/api/v1/notices", headers=admin_headers)
    assert not any(n["id"] == notice_id for n in res_list.json())
