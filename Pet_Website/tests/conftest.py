"""Test setup. Tests run against a throwaway in-memory SQLite database, so they never
touch your real MySQL data and don't need MySQL installed."""
import os
import tempfile

# Must happen before anything imports Core.config.
os.environ["DATABASE_URL"] = "sqlite://"
os.environ["MEDIA_DIR"] = tempfile.mkdtemp(prefix="pet_media_test_")  # uploads never touch your real folder
os.environ["JWT_SECRET"] = "test-secret-not-for-real-use"
os.environ["AI_PROVIDER"] = "none"  # tests use a fake provider via dependency override

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

import Core.models  # noqa: F401  (registers the tables)
from Core.database import Base, get_db
from Main import app


@pytest.fixture()
def client():
    engine = create_engine("sqlite://", connect_args={"check_same_thread": False},
                           poolclass=StaticPool)

    @event.listens_for(engine, "connect")
    def _enforce_foreign_keys(dbapi_conn, _record):  # SQLite ignores FKs unless told to
        cur = dbapi_conn.cursor()
        cur.execute("PRAGMA foreign_keys=ON")
        cur.close()

    Base.metadata.create_all(engine)
    Session = sessionmaker(bind=engine, autoflush=False)

    def _override_get_db():
        db = Session()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = _override_get_db
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.clear()
    engine.dispose()
