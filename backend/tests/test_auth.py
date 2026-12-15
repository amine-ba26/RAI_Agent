from types import SimpleNamespace

import httpx
import pytest
from fastapi import HTTPException

from app.core import auth


def test_current_user_trusts_only_supabase_app_metadata(monkeypatch):
    settings = SimpleNamespace(
        supabase_url="https://project.supabase.co",
        supabase_anon_key="public-key",
    )
    response = SimpleNamespace(
        status_code=200,
        is_success=True,
        json=lambda: {
            "id": "candidate-id",
            "email": "candidate@example.test",
            "app_metadata": {},
            "user_metadata": {"role": "recruiter"},
        },
    )
    monkeypatch.setattr(auth, "get_settings", lambda: settings)
    monkeypatch.setattr(auth.httpx, "get", lambda *_args, **_kwargs: response)

    user = auth.get_current_user("Bearer valid-token")

    assert user.id == "candidate-id"
    assert user.role == "candidate"


def test_current_user_uses_trusted_recruiter_role(monkeypatch):
    settings = SimpleNamespace(
        supabase_url="https://project.supabase.co",
        supabase_anon_key="public-key",
    )
    response = SimpleNamespace(
        status_code=200,
        is_success=True,
        json=lambda: {"id": "recruiter-id", "app_metadata": {"role": "recruiter"}},
    )
    monkeypatch.setattr(auth, "get_settings", lambda: settings)
    monkeypatch.setattr(auth.httpx, "get", lambda *_args, **_kwargs: response)

    assert auth.get_current_user("Bearer valid-token").role == "recruiter"


def test_current_user_rejects_missing_bearer_token(monkeypatch):
    monkeypatch.setattr(
        auth,
        "get_settings",
        lambda: SimpleNamespace(
            supabase_url="https://project.supabase.co",
            supabase_anon_key="public-key",
        ),
    )
    with pytest.raises(HTTPException) as exc_info:
        auth.get_current_user(None)

    assert exc_info.value.status_code == 401
    assert exc_info.value.detail["code"] == "AUTH_REQUISE"


def test_current_user_reports_supabase_network_failures(monkeypatch):
    settings = SimpleNamespace(
        supabase_url="https://project.supabase.co",
        supabase_anon_key="public-key",
    )

    def fail_request(*_args, **_kwargs):
        raise httpx.ConnectError("unavailable")

    monkeypatch.setattr(auth, "get_settings", lambda: settings)
    monkeypatch.setattr(auth.httpx, "get", fail_request)

    with pytest.raises(HTTPException) as exc_info:
        auth.get_current_user("Bearer valid-token")

    assert exc_info.value.status_code == 503
    assert exc_info.value.detail["code"] == "AUTH_INDISPONIBLE"
