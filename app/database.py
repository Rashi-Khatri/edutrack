import os
from typing import AsyncGenerator, Dict, Tuple
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit
from dotenv import load_dotenv
from sqlalchemy.ext.asyncio import (
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)
from sqlalchemy.orm import DeclarativeBase
from app.config import settings

load_dotenv()


def prepare_async_database_url(raw_url: str) -> Tuple[str, Dict]:
    """
    Normalize DATABASE_URL for SQLAlchemy async engines.
    Cleanly converts Neon / Render PostgreSQL strings (postgres:// or postgresql://)
    into postgresql+asyncpg:// and translates sslmode/channel_binding query params
    into asyncpg-compatible connect_args.
    """
    url = (raw_url or "").strip()
    lower = url.lower()

    if "sqlite" in lower:
        if url.startswith("sqlite://") and not url.startswith("sqlite+aiosqlite://"):
            url = url.replace("sqlite://", "sqlite+aiosqlite://", 1)
        return url, {"check_same_thread": False}

    # Normalize PostgreSQL scheme to asyncpg driver
    if url.startswith("postgres://"):
        url = "postgresql+asyncpg://" + url[len("postgres://"):]
    elif url.startswith("postgresql://"):
        url = "postgresql+asyncpg://" + url[len("postgresql://"):]
    elif url.startswith("postgresql+psycopg2://"):
        url = "postgresql+asyncpg://" + url[len("postgresql+psycopg2://"):]

    parts = urlsplit(url)
    query_params = parse_qsl(parts.query, keep_blank_values=True)

    ssl_required = "neon.tech" in (parts.hostname or "").lower()
    filtered_params = []
    for key, value in query_params:
        k_lower = key.lower()
        if k_lower == "sslmode":
            if value.lower() in ("require", "verify-ca", "verify-full", "prefer"):
                ssl_required = True
            elif value.lower() == "disable":
                ssl_required = False
            continue
        if k_lower == "channel_binding":
            # asyncpg does not accept channel_binding as a URL query kwarg
            continue
        if k_lower == "ssl":
            if value.lower() in ("true", "1", "require"):
                ssl_required = True
            continue
        filtered_params.append((key, value))

    clean_query = urlencode(filtered_params)
    clean_url = urlunsplit((parts.scheme, parts.netloc, parts.path, clean_query, parts.fragment))

    connect_args: Dict = {}
    if ssl_required:
        connect_args["ssl"] = "require"

    return clean_url, connect_args


# Read DATABASE_URL from environment variable first, falling back to settings
raw_database_url = os.getenv("DATABASE_URL") or settings.DATABASE_URL
async_database_url, connect_args = prepare_async_database_url(raw_database_url)

engine_kwargs: Dict = {}
if "sqlite" in async_database_url.lower():
    engine_kwargs["connect_args"] = connect_args
else:
    engine_kwargs.update({
        "pool_size": settings.DB_POOL_SIZE,
        "max_overflow": settings.DB_MAX_OVERFLOW,
        "pool_pre_ping": settings.DB_POOL_PRE_PING,
        "pool_recycle": settings.DB_POOL_RECYCLE,
        "pool_timeout": settings.DB_POOL_TIMEOUT,
    })
    if connect_args:
        engine_kwargs["connect_args"] = connect_args

engine = create_async_engine(async_database_url, echo=False, **engine_kwargs)

async_session_maker = async_sessionmaker(
    bind=engine,
    class_=AsyncSession,
    expire_on_commit=False,
    autocommit=False,
    autoflush=False,
)


class Base(DeclarativeBase):
    """Base model class for all SQLAlchemy entities."""
    pass


async def get_db() -> AsyncGenerator[AsyncSession, None]:
    """Dependency for providing an async database session per request."""
    async with async_session_maker() as session:
        try:
            yield session
            await session.commit()
        except Exception:
            await session.rollback()
            raise
        finally:
            await session.close()
