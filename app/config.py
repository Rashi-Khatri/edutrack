import json
import os
from typing import List
from dotenv import load_dotenv
from pydantic_settings import BaseSettings, SettingsConfigDict

# Load environment variables from .env if present (OS env vars still take precedence)
load_dotenv()


class Settings(BaseSettings):
    PROJECT_NAME: str = "EduTrack - Multi-Tenant Student Management System"
    VERSION: str = "1.0.0"
    API_V1_STR: str = "/api/v1"

    # Database
    DATABASE_URL: str = os.getenv("DATABASE_URL", "sqlite+aiosqlite:///./edutrack.db")
    DB_POOL_SIZE: int = 20
    DB_MAX_OVERFLOW: int = 10
    DB_POOL_PRE_PING: bool = True
    DB_POOL_RECYCLE: int = 1800
    DB_POOL_TIMEOUT: int = 30

    # JWT Authentication
    SECRET_KEY: str = "supersecret-production-grade-random-key-change-in-production-min32chars"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24  # 24 hours

    # CORS (supports comma-separated string or JSON list in CORS_ORIGINS env var)
    CORS_ORIGINS: str = ""
    ALLOWED_ORIGINS: List[str] = ["*"]

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=True,
        extra="ignore",
    )

    @property
    def is_sqlite(self) -> bool:
        return "sqlite" in self.DATABASE_URL.lower()

    @property
    def is_postgres(self) -> bool:
        lower = self.DATABASE_URL.lower()
        return "postgresql" in lower or "postgres" in lower

    @property
    def cors_origins_list(self) -> List[str]:
        """Parse CORS_ORIGINS (comma-separated or JSON array) and always include local Vite dev origin."""
        origins = [
            "http://localhost:5173",
            "http://127.0.0.1:5173",
        ]
        raw = (self.CORS_ORIGINS or "").strip()
        if raw:
            parsed: List[str] = []
            if raw.startswith("["):
                try:
                    data = json.loads(raw)
                    if isinstance(data, list):
                        parsed = [str(item).strip().rstrip("/") for item in data if str(item).strip()]
                except json.JSONDecodeError:
                    parsed = [o.strip().rstrip("/") for o in raw.split(",") if o.strip()]
            else:
                parsed = [o.strip().rstrip("/") for o in raw.split(",") if o.strip()]
            for origin in parsed:
                if origin and origin not in origins:
                    origins.append(origin)
        else:
            for origin in self.ALLOWED_ORIGINS:
                clean = str(origin).strip().rstrip("/")
                if clean and clean not in origins:
                    origins.append(clean)
        return origins


settings = Settings()
