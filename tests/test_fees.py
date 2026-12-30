import uuid
from datetime import date
from decimal import Decimal
import pytest
from httpx import AsyncClient


@pytest.mark.asyncio
async def test_admin_can_create_fee_and_auto_calculate_total(client: AsyncClient, seed_data: dict):
    admin_headers = seed_data["headers"]["t1_admin"]
    alice_id = str(seed_data["t1_alice"].id)

    # 1. Create a fee record with tuition and misc fees (Pending must clear payment_mode)
    payload = {
        "student_id": alice_id,
        "session": "2026-2027",
        "due_date": "2026-05-15",
        "tuition_fee": "1200.00",
        "miscellaneous_fee": "300.00",
        "status": "Pending",
        "payment_mode": "Online",
        "remarks": "Term 2 tuition",
    }
    res = await client.post("/api/v1/fees", headers=admin_headers, json=payload)
    assert res.status_code == 201
    data = res.json()
    assert data["student_id"] == alice_id
    assert float(data["tuition_fee"]) == 1200.0
    assert float(data["miscellaneous_fee"]) == 300.0
    # Auto-calculated total_amount
    assert float(data["total_amount"]) == 1500.0
    assert data["status"] == "Pending"
    assert data["payment_mode"] is None
    assert data["paid_date"] is None
    assert data["reference_no"] is None
    assert data["reference_date"] is None
    assert data["student"] is not None
    assert data["student"]["user"]["full_name"] is not None


@pytest.mark.asyncio
async def test_admin_can_list_fees_and_view_summary_stats(client: AsyncClient, seed_data: dict):
    admin_headers = seed_data["headers"]["t1_admin"]
    alice_id = str(seed_data["t1_alice"].id)
    bob_id = str(seed_data["t1_bob"].id)

    # Create 1 Paid fee and 1 Pending fee
    await client.post(
        "/api/v1/fees",
        headers=admin_headers,
        json={
            "student_id": alice_id,
            "due_date": "2026-01-10",
            "paid_date": "2026-01-08",
            "tuition_fee": "1000.00",
            "miscellaneous_fee": "200.00",
            "status": "Paid",
            "payment_mode": "Online",
        },
    )
    await client.post(
        "/api/v1/fees",
        headers=admin_headers,
        json={
            "student_id": bob_id,
            "due_date": "2026-02-15",
            "tuition_fee": "1000.00",
            "miscellaneous_fee": "500.00",
            "status": "Pending",
        },
    )

    res = await client.get("/api/v1/fees", headers=admin_headers)
    assert res.status_code == 200
    data = res.json()
    assert data["total"] >= 2
    assert "stats" in data
    stats = data["stats"]
    assert stats["total_amount"] >= 2700.0
    assert stats["paid_amount"] >= 1200.0
    assert stats["pending_amount"] >= 1500.0
    assert len(stats["monthly_trend"]) == 12


@pytest.mark.asyncio
async def test_admin_can_update_fee_record(client: AsyncClient, seed_data: dict):
    admin_headers = seed_data["headers"]["t1_admin"]
    alice_id = str(seed_data["t1_alice"].id)

    create_res = await client.post(
        "/api/v1/fees",
        headers=admin_headers,
        json={
            "student_id": alice_id,
            "due_date": "2026-03-10",
            "tuition_fee": "1000.00",
            "miscellaneous_fee": "200.00",
            "status": "Pending",
        },
    )
    fee_id = create_res.json()["id"]

    # Mark as Paid via PATCH
    update_res = await client.patch(
        f"/api/v1/fees/{fee_id}",
        headers=admin_headers,
        json={
            "status": "Paid",
            "payment_mode": "Cash",
            "miscellaneous_fee": "250.00",
        },
    )
    assert update_res.status_code == 200
    updated_data = update_res.json()
    assert updated_data["status"] == "Paid"
    assert updated_data["payment_mode"] == "Cash"
    assert float(updated_data["miscellaneous_fee"]) == 250.0
    assert float(updated_data["total_amount"]) == 1250.0
    assert updated_data["paid_date"] is not None


@pytest.mark.asyncio
async def test_admin_can_delete_fee_record(client: AsyncClient, seed_data: dict):
    admin_headers = seed_data["headers"]["t1_admin"]
    alice_id = str(seed_data["t1_alice"].id)

    create_res = await client.post(
        "/api/v1/fees",
        headers=admin_headers,
        json={
            "student_id": alice_id,
            "due_date": "2026-06-10",
            "tuition_fee": "500.00",
            "miscellaneous_fee": "100.00",
            "status": "Pending",
        },
    )
    fee_id = create_res.json()["id"]

    del_res = await client.delete(f"/api/v1/fees/{fee_id}", headers=admin_headers)
    assert del_res.status_code == 200

    # Verify not found after deletion
    del_again = await client.delete(f"/api/v1/fees/{fee_id}", headers=admin_headers)
    assert del_again.status_code == 404


@pytest.mark.asyncio
async def test_student_can_only_view_own_fees(client: AsyncClient, seed_data: dict):
    admin_headers = seed_data["headers"]["t1_admin"]
    alice_headers = seed_data["headers"]["t1_alice"]
    alice_id = str(seed_data["t1_alice"].id)
    bob_id = str(seed_data["t1_bob"].id)

    # Admin creates fees for Alice and Bob
    await client.post(
        "/api/v1/fees",
        headers=admin_headers,
        json={
            "student_id": alice_id,
            "due_date": "2026-01-10",
            "tuition_fee": "1200.00",
            "miscellaneous_fee": "300.00",
            "status": "Paid",
        },
    )
    await client.post(
        "/api/v1/fees",
        headers=admin_headers,
        json={
            "student_id": bob_id,
            "due_date": "2026-01-10",
            "tuition_fee": "1200.00",
            "miscellaneous_fee": "300.00",
            "status": "Paid",
        },
    )

    # Alice queries /api/v1/fees -> strictly sees ONLY Alice's fee record
    alice_res = await client.get("/api/v1/fees", headers=alice_headers)
    assert alice_res.status_code == 200
    alice_data = alice_res.json()
    assert alice_data["total"] == 1
    for item in alice_data["items"]:
        assert item["student_id"] == alice_id

    # Student cannot create, update, or delete fees
    blocked_post = await client.post(
        "/api/v1/fees",
        headers=alice_headers,
        json={"student_id": alice_id, "due_date": "2026-07-01"},
    )
    assert blocked_post.status_code == 403


@pytest.mark.asyncio
async def test_teacher_strictly_blocked_from_fees(client: AsyncClient, seed_data: dict):
    teacher_headers = seed_data["headers"]["t1_teacher"]

    # Teacher blocked from GET /api/v1/fees
    res_get = await client.get("/api/v1/fees", headers=teacher_headers)
    assert res_get.status_code == 403

    # Teacher blocked from POST /api/v1/fees
    res_post = await client.post("/api/v1/fees", headers=teacher_headers, json={})
    assert res_post.status_code == 403


@pytest.mark.asyncio
async def test_auto_receipt_generation_on_paid_status(client: AsyncClient, seed_data: dict):
    admin_headers = seed_data["headers"]["t1_admin"]
    alice_id = str(seed_data["t1_alice"].id)

    # 1. Create a fee directly with status 'Paid' -> receipt_no auto-generated
    res1 = await client.post(
        "/api/v1/fees",
        headers=admin_headers,
        json={
            "student_id": alice_id,
            "session": "2026-2027",
            "due_date": "2026-04-10",
            "tuition_fee": "4500.00",
            "miscellaneous_fee": "500.00",
            "status": "Paid",
            "payment_mode": "Online Payment",
            "reference_no": "TXN-AUTO-01",
        },
    )
    assert res1.status_code == 201
    data1 = res1.json()
    assert data1["receipt_no"] is not None
    assert "26-27" in data1["receipt_no"]
    assert data1["payment_mode"] == "Online Payment"
    assert data1["reference_no"] == "TXN-AUTO-01"
    assert data1["reference_date"] is not None

    # 2. Create a fee with 'Pending', then update to 'Paid' -> receipt_no auto-generated
    res2 = await client.post(
        "/api/v1/fees",
        headers=admin_headers,
        json={
            "student_id": alice_id,
            "session": "2026-2027",
            "due_date": "2026-05-10",
            "tuition_fee": "4000.00",
            "miscellaneous_fee": "500.00",
            "status": "Pending",
        },
    )
    assert res2.status_code == 201
    fee2_id = res2.json()["id"]
    assert res2.json()["receipt_no"] is None

    # Patch to Paid
    update_res = await client.patch(
        f"/api/v1/fees/{fee2_id}",
        headers=admin_headers,
        json={
            "status": "Paid",
            "payment_mode": "UPI",
            "reference_no": "UPI-AUTO-02",
        },
    )
    assert update_res.status_code == 200
    data2 = update_res.json()
    assert data2["receipt_no"] is not None
    assert data2["payment_mode"] == "UPI"
    assert data2["reference_no"] == "UPI-AUTO-02"
    assert data2["reference_date"] is not None
    # Ensure sequential increment
    assert data2["receipt_no"] != data1["receipt_no"]


@pytest.mark.asyncio
async def test_pending_and_overdue_clear_payment_mode_fields(client: AsyncClient, seed_data: dict):
    admin_headers = seed_data["headers"]["t1_admin"]
    alice_id = str(seed_data["t1_alice"].id)

    # 1. Creating Overdue fee with payment_mode/reference_no must force them to None
    res_overdue = await client.post(
        "/api/v1/fees",
        headers=admin_headers,
        json={
            "student_id": alice_id,
            "due_date": "2026-03-01",
            "tuition_fee": "2000.00",
            "miscellaneous_fee": "500.00",
            "status": "Overdue",
            "payment_mode": "Online Payment",
            "reference_no": "SHOULD-CLEAR",
            "paid_date": "2026-03-02",
        },
    )
    assert res_overdue.status_code == 201
    overdue_data = res_overdue.json()
    assert overdue_data["status"] == "Overdue"
    assert overdue_data["payment_mode"] is None
    assert overdue_data["paid_date"] is None
    assert overdue_data["reference_no"] is None
    assert overdue_data["reference_date"] is None

    fee_id = overdue_data["id"]

    # 2. Updating Overdue -> Paid without payment_mode defaults to 'Online Payment'
    res_paid = await client.patch(
        f"/api/v1/fees/{fee_id}",
        headers=admin_headers,
        json={"status": "Paid"},
    )
    assert res_paid.status_code == 200
    paid_data = res_paid.json()
    assert paid_data["status"] == "Paid"
    assert paid_data["payment_mode"] == "Online Payment"
    assert paid_data["paid_date"] is not None
    assert paid_data["reference_date"] is not None

    # 3. Updating Paid -> Pending clears payment_mode, paid_date, reference_no, reference_date
    res_pending = await client.patch(
        f"/api/v1/fees/{fee_id}",
        headers=admin_headers,
        json={"status": "Pending", "payment_mode": "Cash"},
    )
    assert res_pending.status_code == 200
    pending_data = res_pending.json()
    assert pending_data["status"] == "Pending"
    assert pending_data["payment_mode"] is None
    assert pending_data["paid_date"] is None
    assert pending_data["reference_no"] is None
    assert pending_data["reference_date"] is None


