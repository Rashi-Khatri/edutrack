import pytest
from httpx import AsyncClient


@pytest.mark.asyncio
async def test_student_pagination(client: AsyncClient, seed_data: dict):
    """
    Requirement: Pagination on student lists with total count and page metadata.
    """
    headers = seed_data["headers"]["t1_teacher"]

    # Request page 1 with page_size 1
    res = await client.get("/api/v1/students?page=1&page_size=1", headers=headers)
    assert res.status_code == 200
    data = res.json()

    assert data["total"] == 2
    assert data["page"] == 1
    assert data["page_size"] == 1
    assert data["pages"] == 2
    assert len(data["items"]) == 1


@pytest.mark.asyncio
async def test_student_can_view_own_record(client: AsyncClient, seed_data: dict):
    """
    Student: Read-only access to only their own record (student_id == current_user.student_id).
    """
    alice_headers = seed_data["headers"]["t1_alice"]
    alice_id = str(seed_data["t1_alice"].id)

    # 1. Via /students/me
    res_me = await client.get("/api/v1/students/me", headers=alice_headers)
    assert res_me.status_code == 200
    assert res_me.json()["id"] == alice_id
    assert res_me.json()["admission_number"] == "SPR-001"

    # 2. Via /students/{id}
    res_id = await client.get(f"/api/v1/students/{alice_id}", headers=alice_headers)
    assert res_id.status_code == 200
    assert res_id.json()["id"] == alice_id


@pytest.mark.asyncio
async def test_admin_can_create_and_delete_student(client: AsyncClient, seed_data: dict):
    headers = seed_data["headers"]["t1_admin"]
    class_id = str(seed_data["t1_class"].id)

    # 1. Create Student with Father, Mother, Date of Admission, and Date of Birth details
    create_res = await client.post(
        "/api/v1/students",
        headers=headers,
        json={
            "class_id": class_id,
            "admission_number": "SPR-NEW-999",
            "roll_number": "999",
            "email": "newstudent@springfield.edu",
            "password": "Password123!",
            "full_name": "New Student",
            "gender": "Male",
            "admission_date": "2026-02-15",
            "date_of_birth": "2011-06-20",
            "father_name": "John Doe Sr.",
            "father_contact": "+1-555-0901",
            "mother_name": "Jane Doe",
            "mother_contact": "+1-555-0902",
        },
    )
    assert create_res.status_code == 201
    new_student = create_res.json()
    new_id = new_student["id"]
    assert new_student["admission_date"] == "2026-02-15"
    assert new_student["date_of_birth"] == "2011-06-20"
    assert new_student["father_name"] == "John Doe Sr."
    assert new_student["father_contact"] == "+1-555-0901"
    assert new_student["mother_name"] == "Jane Doe"
    assert new_student["mother_contact"] == "+1-555-0902"

    # 2. Update Student via PATCH
    update_res = await client.patch(
        f"/api/v1/students/{new_id}",
        headers=headers,
        json={
            "admission_date": "2026-02-20",
            "date_of_birth": "2011-06-25",
            "father_name": "Jonathan Doe",
            "mother_contact": "+1-555-0999",
        },
    )
    assert update_res.status_code == 200
    assert update_res.json()["admission_date"] == "2026-02-20"
    assert update_res.json()["date_of_birth"] == "2011-06-25"
    assert update_res.json()["father_name"] == "Jonathan Doe"
    assert update_res.json()["mother_contact"] == "+1-555-0999"

    # 3. Delete Student
    del_res = await client.delete(f"/api/v1/students/{new_id}", headers=headers)
    assert del_res.status_code == 200


@pytest.mark.asyncio
async def test_student_gender_and_class_filtering(client: AsyncClient, seed_data: dict):
    headers = seed_data["headers"]["t1_teacher"]
    class_id = str(seed_data["t1_class"].id)

    # 1. Filter by Female
    res_female = await client.get("/api/v1/students?gender=Female", headers=headers)
    assert res_female.status_code == 200
    females = res_female.json()["items"]
    assert len(females) == 1
    assert females[0]["gender"] == "Female"
    assert females[0]["admission_number"] == "SPR-001"

    # 2. Filter by Male
    res_male = await client.get("/api/v1/students?gender=Male", headers=headers)
    assert res_male.status_code == 200
    males = res_male.json()["items"]
    assert len(males) == 1
    assert males[0]["gender"] == "Male"
    assert males[0]["admission_number"] == "SPR-002"

    # 3. Filter by Class and Gender
    res_combined = await client.get(f"/api/v1/students?class_id={class_id}&gender=Female", headers=headers)
    assert res_combined.status_code == 200
    assert len(res_combined.json()["items"]) == 1


@pytest.mark.asyncio
async def test_student_demographics_stats(client: AsyncClient, seed_data: dict):
    teacher_headers = seed_data["headers"]["t1_teacher"]
    admin_headers = seed_data["headers"]["t1_admin"]

    # 1. Teacher access to /students/stats
    res = await client.get("/api/v1/students/stats", headers=teacher_headers)
    assert res.status_code == 200
    data = res.json()
    assert data["total"] == 2
    assert data["active_students"] == 2
    assert data["boys"] == 1
    assert data["girls"] == 1
    assert data["boys_count"] == 1
    assert data["girls_count"] == 1
    assert data["boys_percentage"] == 50.0
    assert data["girls_percentage"] == 50.0
    assert data["active_teachers"] == 1
    assert "average_attendance" in data

    # 2. Shared /dashboard/stats access for both Admin and Teacher returning identical live counts
    res_dash = await client.get("/api/v1/dashboard/stats", headers=admin_headers)
    assert res_dash.status_code == 200
    data_dash = res_dash.json()
    assert data_dash["active_students"] == data["active_students"]
    assert data_dash["active_teachers"] == data["active_teachers"]
    assert data_dash["boys_count"] == data["boys_count"]
    assert data_dash["girls_count"] == data["girls_count"]
    assert data_dash["average_attendance"] == data["average_attendance"]


@pytest.mark.asyncio
async def test_student_update_and_withdrawal_deactivates_login(client: AsyncClient, seed_data: dict):
    admin_headers = seed_data["headers"]["t1_admin"]
    alice_id = str(seed_data["t1_alice"].id)

    # 1. Update student details
    patch_res = await client.patch(
        f"/api/v1/students/{alice_id}",
        headers=admin_headers,
        json={
            "full_name": "Alice Walker-Smith",
            "father_name": "Thomas Smith",
            "father_contact": "+1-555-9999",
            "mother_name": "Sarah Smith",
            "mother_contact": "+1-555-8888",
        },
    )
    assert patch_res.status_code == 200
    updated = patch_res.json()
    assert updated["full_name"] == "Alice Walker-Smith"
    assert updated["father_name"] == "Thomas Smith"
    assert updated["status"] == "Active"

    # 2. Withdraw student
    withdraw_res = await client.patch(
        f"/api/v1/students/{alice_id}",
        headers=admin_headers,
        json={
            "status": "Withdrawn",
            "withdrawal_date": "2026-03-20",
            "withdrawal_reason": "Relocated to another state",
        },
    )
    assert withdraw_res.status_code == 200
    withdrawn = withdraw_res.json()
    assert withdrawn["status"] == "Withdrawn"
    assert withdrawn["withdrawal_date"] == "2026-03-20"
    assert withdrawn["withdrawal_reason"] == "Relocated to another state"

    # 3. Verify status filtering
    res_active = await client.get("/api/v1/students?status=Active", headers=admin_headers)
    assert res_active.status_code == 200
    active_ids = [s["id"] for s in res_active.json()["items"]]
    assert alice_id not in active_ids

    res_withdrawn = await client.get("/api/v1/students?status=Withdrawn", headers=admin_headers)
    assert res_withdrawn.status_code == 200
    withdrawn_ids = [s["id"] for s in res_withdrawn.json()["items"]]
    assert alice_id in withdrawn_ids

    # 4. Verify user login is deactivated
    subdomain = seed_data["t1"].subdomain
    login_res = await client.post(
        "/api/v1/auth/login",
        json={"subdomain": subdomain, "email": "alice@springfield.edu", "password": "StudentPass123!"},
    )
    # Deactivated user login rejected
    assert login_res.status_code in (401, 403)

    # 5. Re-activate student
    reactivate_res = await client.patch(
        f"/api/v1/students/{alice_id}",
        headers=admin_headers,
        json={"status": "Active"},
    )
    assert reactivate_res.status_code == 200
    assert reactivate_res.json()["status"] == "Active"


@pytest.mark.asyncio
async def test_teacher_update_and_active_toggle(client: AsyncClient, seed_data: dict):
    admin_headers = seed_data["headers"]["t1_admin"]
    teacher_id = str(seed_data["t1_teacher"].id)

    # 1. Update teacher details
    res_update = await client.patch(
        f"/api/v1/users/teachers/{teacher_id}",
        headers=admin_headers,
        json={
            "full_name": "Prof. Sarah J. Jenkins",
            "contact_number": "+91 99999 88888",
            "residential_address": "42, Academic Boulevard",
            "is_active": False,
        },
    )
    assert res_update.status_code == 200
    teacher_data = res_update.json()
    assert teacher_data["full_name"] == "Prof. Sarah J. Jenkins"
    assert teacher_data["contact_number"] == "+91 99999 88888"
    assert teacher_data["is_active"] is False

    # 2. Filter teachers by active / inactive
    res_active = await client.get("/api/v1/users/teachers?is_active=true", headers=admin_headers)
    assert res_active.status_code == 200
    assert teacher_id not in [t["id"] for t in res_active.json()]

    res_inactive = await client.get("/api/v1/users/teachers?is_active=false", headers=admin_headers)
    assert res_inactive.status_code == 200
    assert teacher_id in [t["id"] for t in res_inactive.json()]

    # Re-activate teacher
    res_reactivate = await client.patch(
        f"/api/v1/users/teachers/{teacher_id}",
        headers=admin_headers,
        json={"is_active": True},
    )
    assert res_reactivate.status_code == 200
    assert res_reactivate.json()["is_active"] is True


@pytest.mark.asyncio
async def test_next_admission_number_auto_increment(client: AsyncClient, seed_data: dict):
    admin_headers = seed_data["headers"]["t1_admin"]

    # 1. Fetch next admission number for tenant 1 (has SPR-001, SPR-002 -> SPR-003)
    res = await client.get("/api/v1/students/next-admission-number", headers=admin_headers)
    assert res.status_code == 200
    data = res.json()
    assert "next_admission_number" in data
    assert data["next_admission_number"] == "SPR-003"


@pytest.mark.asyncio
async def test_student_registration_and_update_with_class_section_session_autocreate(
    client: AsyncClient, seed_data: dict
):
    admin_headers = seed_data["headers"]["t1_admin"]

    # 1. Register a student with a new session '2027-2028' that doesn't exist yet for Grade 10 - Section B
    payload = {
        "class_name": "Grade 10",
        "section": "Section B",
        "session": "2027-2028",
        "admission_number": "SPR-NEW-2027",
        "roll_number": "201",
        "full_name": "New Session Student",
        "email": "newsession@springfield.edu",
        "password": "Password123!",
        "gender": "Female",
    }
    res = await client.post("/api/v1/students", headers=admin_headers, json=payload)
    assert res.status_code == 201
    created_student = res.json()
    assert created_student["admission_number"] == "SPR-NEW-2027"
    assert created_student["class_"]["name"] == "Grade 10"
    assert created_student["class_"]["section"] == "B"
    assert created_student["class_"]["academic_year"] == "2027-2028"

    # Verify that the class was auto-created in the classes list
    res_classes = await client.get("/api/v1/classes", headers=admin_headers)
    assert res_classes.status_code == 200
    all_classes = res_classes.json()
    matching_class = [
        c for c in all_classes
        if c["name"] == "Grade 10" and c["section"] == "B" and c["academic_year"] == "2027-2028"
    ]
    assert len(matching_class) == 1

    # 2. Update the student to Grade 10 - Section A - 2027-2028
    res_update = await client.patch(
        f"/api/v1/students/{created_student['id']}",
        headers=admin_headers,
        json={
            "class_name": "Grade 10",
            "section": "A",
            "session": "2027-2028",
        },
    )
    assert res_update.status_code == 200
    updated_student = res_update.json()
    assert updated_student["class_"]["name"] == "Grade 10"
    assert updated_student["class_"]["section"] == "A"
    assert updated_student["class_"]["academic_year"] == "2027-2028"
