import pytest
from httpx import AsyncClient


@pytest.mark.asyncio
async def test_teacher_create_test_and_batch_marks(client: AsyncClient, seed_data: dict):
    teacher_headers = seed_data["headers"]["t1_teacher"]
    class_id = str(seed_data["t1_class"].id)
    math_id = str(seed_data["t1_math"].id)
    alice_id = str(seed_data["t1_alice"].id)
    bob_id = str(seed_data["t1_bob"].id)

    # 1. Create Chapter Test
    test_res = await client.post(
        "/api/v1/chapter-tests",
        headers=teacher_headers,
        json={
            "class_id": class_id,
            "subject_id": math_id,
            "title": "Chapter 3: Calculus Fundamentals",
            "chapter_number": 3,
            "max_marks": 100.00,
            "test_date": "2026-03-01",
        },
    )
    assert test_res.status_code == 201
    test_id = test_res.json()["id"]

    # 2. Batch Record Marks
    marks_res = await client.post(
        "/api/v1/marks/batch",
        headers=teacher_headers,
        json={
            "test_id": test_id,
            "entries": [
                {"student_id": alice_id, "marks_obtained": 95.00, "remarks": "Excellent mastery"},
                {"student_id": bob_id, "marks_obtained": 82.50, "remarks": "Solid performance"},
            ],
        },
    )
    assert marks_res.status_code == 201
    assert len(marks_res.json()) == 2


@pytest.mark.asyncio
async def test_student_can_view_own_marks_and_trends(client: AsyncClient, seed_data: dict):
    alice_headers = seed_data["headers"]["t1_alice"]
    alice_id = str(seed_data["t1_alice"].id)

    # 1. Own marks via /marks/my-marks (enriched with subject, test, chapters, max marks, date)
    res_my_marks = await client.get("/api/v1/marks/my-marks", headers=alice_headers)
    assert res_my_marks.status_code == 200
    marks_list = res_my_marks.json()
    assert len(marks_list) >= 2
    first_mark = marks_list[0]
    assert first_mark["subject_name"] == "Mathematics"
    assert "test_title" in first_mark
    assert "max_marks" in first_mark
    assert "test_date" in first_mark

    # 1b. Own marks via /students/me/marks and /marks
    res_alias = await client.get("/api/v1/students/me/marks", headers=alice_headers)
    assert res_alias.status_code == 200
    assert len(res_alias.json()) >= 2

    res_general = await client.get("/api/v1/marks", headers=alice_headers)
    assert res_general.status_code == 200
    assert len(res_general.json()) >= 2

    # 2. Own marks via /marks/student/{alice_id}
    res_marks = await client.get(f"/api/v1/marks/student/{alice_id}", headers=alice_headers)
    assert res_marks.status_code == 200

    # 3. Improvement Trends via /students/{alice_id}/trends
    res_trends = await client.get(f"/api/v1/students/{alice_id}/trends", headers=alice_headers)
    assert res_trends.status_code == 200
    trends_data = res_trends.json()
    assert trends_data["student_id"] == alice_id
    assert trends_data["total_tests_taken"] >= 2
    assert len(trends_data["subjects"]) >= 1

    math_trend = trends_data["subjects"][0]
    assert math_trend["subject_name"] == "Mathematics"
    # Alice progressed from 70% to 90% -> upward trajectory!
    assert math_trend["trend_direction"] == "UPWARD"


@pytest.mark.asyncio
async def test_student_blocked_from_other_student_marks_and_trends(client: AsyncClient, seed_data: dict):
    alice_headers = seed_data["headers"]["t1_alice"]
    bob_id = str(seed_data["t1_bob"].id)

    # 1. Attempt to view Bob's marks
    res1 = await client.get(f"/api/v1/marks/student/{bob_id}", headers=alice_headers)
    assert res1.status_code == 403

    # 2. Attempt to view Bob's trends
    res2 = await client.get(f"/api/v1/students/{bob_id}/trends", headers=alice_headers)
    assert res2.status_code == 403


@pytest.mark.asyncio
async def test_multi_chapter_test_and_subject_hierarchy(client: AsyncClient, seed_data: dict):
    teacher_headers = seed_data["headers"]["t1_teacher"]
    class_id = str(seed_data["t1_class"].id)

    # 1. Teacher creates a new subject for class
    subj_res = await client.post(
        "/api/v1/subjects",
        headers=teacher_headers,
        json={
            "class_id": class_id,
            "name": "Organic Chemistry",
            "code": "CHEM-101",
        },
    )
    assert subj_res.status_code == 201
    subj_data = subj_res.json()
    chem_id = subj_data["id"]
    assert subj_data["tests_count"] == 0

    # 2. Teacher creates multi-chapter test
    test_res = await client.post(
        "/api/v1/chapter-tests",
        headers=teacher_headers,
        json={
            "class_id": class_id,
            "subject_id": chem_id,
            "title": "Combined Unit Test 1: Hydrocarbons & Alkanes",
            "chapters_covered": "Ch 1, Ch 2, Ch 3",
            "max_marks": 75.00,
            "test_date": "2026-03-10",
        },
    )
    assert test_res.status_code == 201
    test_data = test_res.json()
    assert test_data["chapters_covered"] == "Ch 1, Ch 2, Ch 3"
    assert test_data["chapter_number"] == 1

    # 3. List subjects for class and assert tests_count reflects the new test
    subjs_list = await client.get(f"/api/v1/subjects?class_id={class_id}", headers=teacher_headers)
    assert subjs_list.status_code == 200
    chem_subj = next((s for s in subjs_list.json() if s["id"] == chem_id), None)
    assert chem_subj is not None
    assert chem_subj["tests_count"] == 1


@pytest.mark.asyncio
async def test_create_subject_without_code_auto_generates_unique_code(client: AsyncClient, seed_data: dict):
    teacher_headers = seed_data["headers"]["t1_teacher"]
    class_id = str(seed_data["t1_class"].id)

    # 1. Create a subject without providing code
    res1 = await client.post(
        "/api/v1/subjects",
        headers=teacher_headers,
        json={
            "class_id": class_id,
            "name": "Physics",
        },
    )
    assert res1.status_code == 201
    subj1 = res1.json()
    assert subj1["name"] == "Physics"
    assert subj1["code"] == "PHYS-101"

    # 2. Create another subject with same prefix to verify counter increment
    res2 = await client.post(
        "/api/v1/subjects",
        headers=teacher_headers,
        json={
            "class_id": class_id,
            "name": "Physical Education",
        },
    )
    assert res2.status_code == 201
    subj2 = res2.json()
    assert subj2["name"] == "Physical Education"
    assert subj2["code"] == "PHYS-102"

