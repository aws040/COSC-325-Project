from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, sessionmaker

from Core.config import settings

# Keep every MySQL connection in UTC so timestamps are consistent.
_connect_args = (
    {"init_command": "SET time_zone = '+00:00'"}
    if settings.DATABASE_URL.startswith("mysql") else {}
)

engine = create_engine(settings.DATABASE_URL, pool_pre_ping=True, connect_args=_connect_args)

SessionLocal = sessionmaker(bind=engine, autoflush=False)


class Base(DeclarativeBase):
    pass


def get_db():
    """FastAPI dependency: one database session per request."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
