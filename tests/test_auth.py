import pytest
from httpx import AsyncClient


@pytest.mark.asyncio
async def test_login_returns_role_and_institute_branding(client: AsyncClient, seed_data: dict):
    """
    Requirement 1: When any user logs in, the /auth/login and /auth/me APIs
    must return their role along with their institute's institute_name and logo_url.
    """
    # 1. Test Admin Login
    response = await client.post(
        "/api/v1/auth/login",
        json={
            "subdomain": "springfield",
            "email": "admin@springfield.edu",
            "password": "AdminPass123!",
        },
    )
    assert response.status_code == 200, response.text
    data = response.json()

    assert "access_token" in data
    assert data["token_type"] == "bearer"
    user_info = data["user"]
    assert user_info["role"] == "ADMIN"
    assert user_info["institute_name"] == "Springfield Academy"
    assert user_info["logo_url"] == "https://cdn.example.com/springfield.png"
    assert user_info["institute"]["institute_name"] == "Springfield Academy"


@pytest.mark.asyncio
async def test_auth_me_returns_role_and_branding(client: AsyncClient, seed_data: dict):
    """Verify /auth/me endpoint returns role, student_id, and white-label branding."""
    headers = seed_data["headers"]["t1_alice"]
    alice_student_id = str(seed_data["t1_alice"].id)

    response = await client.get("/api/v1/auth/me", headers=headers)
    assert response.status_code == 200
    data = response.json()

    assert data["role"] == "STUDENT"
    assert data["student_id"] == alice_student_id
    assert data["institute_name"] == "Springfield Academy"
    assert data["logo_url"] == "https://cdn.example.com/springfield.png"


@pytest.mark.asyncio
async def test_login_invalid_password_returns_401(client: AsyncClient, seed_data: dict):
    response = await client.post(
        "/api/v1/auth/login",
        json={
            "subdomain": "springfield",
            "email": "admin@springfield.edu",
            "password": "WrongPassword!",
        },
    )
    assert response.status_code == 401
    assert "Invalid email or password" in response.json()["detail"]


@pytest.mark.asyncio
async def test_login_invalid_subdomain_returns_404(client: AsyncClient, seed_data: dict):
    response = await client.post(
        "/api/v1/auth/login",
        json={
            "subdomain": "nonexistent-school",
            "email": "admin@springfield.edu",
            "password": "AdminPass123!",
        },
    )
    assert response.status_code == 404
