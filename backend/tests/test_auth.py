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
            "user_metadata": {"role": "admin"},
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


def test_current_user_uses_trusted_admin_role(monkeypatch):
    settings = SimpleNamespace(
        supabase_url="https://project.supabase.co",
        supabase_anon_key="public-key",
    )
    response = SimpleNamespace(
        status_code=200,
        is_success=True,
        json=lambda: {
            "id": "admin-id",
            "email": "admin@example.test",
            "app_metadata": {"role": "admin"},
            "user_metadata": {"role": "candidate"},
        },
    )
    monkeypatch.setattr(auth, "get_settings", lambda: settings)
    monkeypatch.setattr(auth.httpx, "get", lambda *_args, **_kwargs: response)

    assert auth.get_current_user("Bearer valid-token").role == "admin"


def test_read_only_recruiter_job_access_allows_admin():
    user = auth.AuthenticatedUser(
        id="admin-id",
        email="admin@example.test",
        role="admin",
    )

    assert auth.require_recruiter_or_admin(user) is user


def test_read_only_recruiter_job_access_rejects_candidate():
    user = auth.AuthenticatedUser(
        id="candidate-id",
        email="candidate@example.test",
        role="candidate",
    )

    with pytest.raises(HTTPException) as exc_info:
        auth.require_recruiter_or_admin(user)

    assert exc_info.value.status_code == 403
    assert exc_info.value.detail["code"] == "ROLE_RECRUTEUR_OU_ADMIN_REQUIS"


def test_current_user_blocks_recruiter_request_until_approved(monkeypatch):
    settings = SimpleNamespace(
        supabase_url="https://project.supabase.co",
        supabase_anon_key="public-key",
    )
    response = SimpleNamespace(
        status_code=200,
        is_success=True,
        json=lambda: {
            "id": "recruiter-request-id",
            "email": "recruiter@example.test",
            "app_metadata": {},
            "user_metadata": {"requested_role": "recruiter"},
        },
    )
    monkeypatch.setattr(auth, "get_settings", lambda: settings)
    monkeypatch.setattr(auth.httpx, "get", lambda *_args, **_kwargs: response)

    with pytest.raises(HTTPException) as exc_info:
        auth.get_current_user("Bearer valid-token")

    assert exc_info.value.status_code == 403
    assert exc_info.value.detail["code"] == "RECRUTEUR_EN_ATTENTE"


@pytest.mark.parametrize(
    ("app_metadata", "error_code"),
    [
        ({"recruiter_request_status": "rejected"}, "DEMANDE_RECRUTEUR_REFUSEE"),
        ({"account_status": "suspended"}, "COMPTE_SUSPENDU"),
    ],
)
def test_current_user_blocks_rejected_or_suspended_accounts(monkeypatch, app_metadata, error_code):
    settings = SimpleNamespace(
        supabase_url="https://project.supabase.co",
        supabase_anon_key="public-key",
    )
    response = SimpleNamespace(
        status_code=200,
        is_success=True,
        json=lambda: {
            "id": "restricted-id",
            "app_metadata": app_metadata,
            "user_metadata": {"requested_role": "recruiter"},
        },
    )
    monkeypatch.setattr(auth, "get_settings", lambda: settings)
    monkeypatch.setattr(auth.httpx, "get", lambda *_args, **_kwargs: response)

    with pytest.raises(HTTPException) as exc_info:
        auth.get_current_user("Bearer valid-token")

    assert exc_info.value.status_code == 403
    assert exc_info.value.detail["code"] == error_code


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
