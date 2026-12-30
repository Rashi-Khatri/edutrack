import pytest
from httpx import AsyncClient


@pytest.mark.asyncio
async def test_cross_tenant_class_isolation(client: AsyncClient, seed_data: dict):
    """
    Every table must have a tenant_id for strict data isolation.
    Springfield user must only see Springfield classes.
    Riverdale user must only see Riverdale classes.
    """
    # 1. Springfield Teacher queries classes
    t1_headers = seed_data["headers"]["t1_teacher"]
    res1 = await client.get("/api/v1/classes", headers=t1_headers)
    assert res1.status_code == 200
    classes_t1 = res1.json()
    assert len(classes_t1) == 1
    assert classes_t1[0]["name"] == "Grade 10"

    # 2. Riverdale Admin queries classes
    t2_headers = seed_data["headers"]["t2_admin"]
    res2 = await client.get("/api/v1/classes", headers=t2_headers)
    assert res2.status_code == 200
    classes_t2 = res2.json()
    assert len(classes_t2) == 1
    assert classes_t2[0]["name"] == "Grade 11"


@pytest.mark.asyncio
async def test_cross_tenant_student_isolation(client: AsyncClient, seed_data: dict):
    """
    Springfield Teacher cannot access Riverdale Student record even if student ID is known.
    """
    t1_headers = seed_data["headers"]["t1_teacher"]
    charlie_id = str(seed_data["t2_charlie"].id)

    # Attempt to fetch Riverdale student using Springfield Teacher token
    res = await client.get(f"/api/v1/students/{charlie_id}", headers=t1_headers)
    assert res.status_code == 404
