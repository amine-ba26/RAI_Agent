from copy import deepcopy

import pytest
from fastapi import HTTPException
from fastapi.testclient import TestClient

from app.core.auth import AuthenticatedUser, get_current_user
from app.routers import admin
from app.schemas.admin import AdminAccountStatusUpdate, RecruiterRequestDecision


def test_admin_routes_are_registered():
    from app.main import app

    paths = set(app.openapi()["paths"])

    assert "/api/admin/overview" in paths
    assert "/api/admin/accounts" in paths
    assert "/api/admin/recruiter-requests" in paths


def test_admin_api_rejects_candidate_role():
    from app.main import app

    app.dependency_overrides[get_current_user] = lambda: AuthenticatedUser(
        id="candidate-id",
        email="candidate@example.test",
        role="candidate",
    )
    try:
        response = TestClient(app).get("/api/admin/accounts")
    finally:
        app.dependency_overrides.pop(get_current_user, None)

    assert response.status_code == 403
    assert response.json()["detail"]["code"] == "ROLE_ADMIN_REQUIS"


def _pending_request(*, confirmed=True):
    return {
        "id": "recruiter-request-id",
        "email": "recruiter@example.test",
        "email_confirmed_at": "2026-01-01T00:00:00Z" if confirmed else None,
        "user_metadata": {
            "requested_role": "recruiter",
            "display_name": "Recruiter Example",
            "company_name": "Example Org",
        },
        "app_metadata": {},
    }


def test_approve_recruiter_request_grants_trusted_role(monkeypatch):
    user = _pending_request()
    monkeypatch.setattr(admin, "_get_user", lambda _user_id: user)

    def update_user(_user_id, attributes):
        updated = deepcopy(user)
        updated["app_metadata"] = attributes["app_metadata"]
        return updated

    monkeypatch.setattr(admin, "_updated_user", update_user)

    result = admin.approve_recruiter_request(
        user["id"],
        AuthenticatedUser(id="admin-id", email="admin@example.test", role="admin"),
    )

    assert result["role"] == "recruiter"
    assert result["request_status"] == "approved"


def test_recruiter_request_cannot_be_approved_before_email_confirmation(monkeypatch):
    user = _pending_request(confirmed=False)
    monkeypatch.setattr(admin, "_get_user", lambda _user_id: user)
    monkeypatch.setattr(
        admin,
        "_updated_user",
        lambda *_args, **_kwargs: pytest.fail("unconfirmed request must not be updated"),
    )

    with pytest.raises(HTTPException) as exc_info:
        admin.approve_recruiter_request(
            user["id"],
            AuthenticatedUser(id="admin-id", email="admin@example.test", role="admin"),
        )

    assert exc_info.value.status_code == 409
    assert exc_info.value.detail["code"] == "EMAIL_NON_CONFIRME"


def test_reject_recruiter_request_stores_decision_reason(monkeypatch):
    user = _pending_request()
    monkeypatch.setattr(admin, "_get_user", lambda _user_id: user)
    updated_metadata = {}

    def update_user(_user_id, attributes):
        updated_metadata.update(attributes["app_metadata"])
        updated = deepcopy(user)
        updated["app_metadata"] = attributes["app_metadata"]
        return updated

    monkeypatch.setattr(admin, "_updated_user", update_user)

    result = admin.reject_recruiter_request(
        user["id"],
        RecruiterRequestDecision(reason="Organisation non vérifiée."),
        AuthenticatedUser(id="admin-id", email="admin@example.test", role="admin"),
    )

    assert result["role"] == "recruiter_rejected"
    assert result["request_status"] == "rejected"
    assert updated_metadata["recruiter_request_reason"] == "Organisation non vérifiée."


def test_admin_accounts_cannot_be_suspended(monkeypatch):
    admin_user = {
        "id": "other-admin-id",
        "app_metadata": {"role": "admin"},
    }
    monkeypatch.setattr(admin, "_get_user", lambda _user_id: admin_user)
    monkeypatch.setattr(
        admin,
        "_updated_user",
        lambda *_args, **_kwargs: pytest.fail("admin account must not be updated"),
    )

    with pytest.raises(HTTPException) as exc_info:
        admin.update_account_status(
            admin_user["id"],
            AdminAccountStatusUpdate(is_active=False),
            AuthenticatedUser(id="admin-id", email="admin@example.test", role="admin"),
        )

    assert exc_info.value.status_code == 409
    assert exc_info.value.detail["code"] == "COMPTE_ADMIN_PROTEGE"
