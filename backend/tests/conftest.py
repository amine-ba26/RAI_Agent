"""Pytest configuration using an explicitly configured PostgreSQL test project."""

from __future__ import annotations

import os
import tempfile
from pathlib import Path

import pytest

TEST_ROOT = Path(tempfile.mkdtemp(prefix="responsible-recruit-tests-"))
TEST_DATABASE_URL = os.environ.get("TEST_DATABASE_URL", "").strip()
if TEST_DATABASE_URL and not TEST_DATABASE_URL.startswith(
    ("postgresql://", "postgresql+psycopg://")
):
    raise RuntimeError("TEST_DATABASE_URL must be a PostgreSQL connection URL.")

os.environ["DATABASE_URL"] = TEST_DATABASE_URL or (
    "postgresql+psycopg://test:test@127.0.0.1:1/responsible_recruit_test"
)
os.environ["UPLOAD_DIRECTORY"] = str(TEST_ROOT / "uploads")
os.environ["CHROMA_PERSIST_DIRECTORY"] = str(TEST_ROOT / "chroma")
os.environ["OLLAMA_BASE_URL"] = "http://127.0.0.1:9"
os.environ["OLLAMA_TIMEOUT_SECONDS"] = "0.5"
os.environ["MAX_UPLOAD_SIZE_MB"] = "10"
os.environ["GEMINI_API_KEY"] = ""

from fastapi.testclient import TestClient

from app.core.auth import AuthenticatedUser, get_current_user
from app.core.database import Base, SessionLocal, engine
from app.main import app
from app.services.vector_store import get_vector_store

TEST_RECRUITER = AuthenticatedUser(
    id="00000000-0000-0000-0000-000000000001",
    email="recruiter@example.test",
    role="recruiter",
)
TEST_CANDIDATE = AuthenticatedUser(
    id="00000000-0000-0000-0000-000000000002",
    email="candidate@example.test",
    role="candidate",
)


@pytest.fixture(scope="session")
def client():
    if not TEST_DATABASE_URL:
        pytest.skip("Set TEST_DATABASE_URL to a disposable PostgreSQL test project.")
    app.dependency_overrides[get_current_user] = lambda: TEST_RECRUITER
    try:
        with TestClient(app) as test_client:
            yield test_client
    finally:
        app.dependency_overrides.pop(get_current_user, None)


@pytest.fixture()
def db():
    if not TEST_DATABASE_URL:
        pytest.skip("Set TEST_DATABASE_URL to a disposable PostgreSQL test project.")
    session = SessionLocal()
    try:
        yield session
    finally:
        session.close()


@pytest.fixture(autouse=True)
def reset_state():
    if TEST_DATABASE_URL:
        Base.metadata.drop_all(bind=engine)
        Base.metadata.create_all(bind=engine)
    store = get_vector_store()
    try:
        existing = store.collection.get(include=[])
        ids = existing.get("ids") or []
        if ids:
            store.collection.delete(ids=ids)
    except Exception:  # noqa: BLE001
        pass
    yield


@pytest.fixture()
def as_candidate():
    if not TEST_DATABASE_URL:
        pytest.skip("Set TEST_DATABASE_URL to a disposable PostgreSQL test project.")
    app.dependency_overrides[get_current_user] = lambda: TEST_CANDIDATE
    yield TEST_CANDIDATE
    app.dependency_overrides[get_current_user] = lambda: TEST_RECRUITER


@pytest.fixture()
def make_job(client):
    def _make(**overrides):
        payload = {
            "title": "Développeur Full Stack Python / React",
            "organization": "Entreprise Fictive",
            "description": "Développement d'applications web.",
            "required_criteria": ["Python", "FastAPI", "React", "SQL"],
            "preferred_criteria": ["Docker"],
            "status": "ouverte",
        }
        payload.update(overrides)
        response = client.post("/api/jobs", json=payload)
        assert response.status_code == 201, response.text
        return response.json()

    return _make


@pytest.fixture()
def make_candidate(client, make_job):
    def _make(job_id=None, **overrides):
        if job_id is None:
            job_id = make_job()["id"]
        payload = {"display_name": "Candidat de test"}
        payload.update(overrides)
        response = client.post(f"/api/jobs/{job_id}/candidates", json=payload)
        assert response.status_code == 201, response.text
        return response.json()

    return _make
