"""Restricted administrator endpoints for account and recruiter-request management."""

from __future__ import annotations

from datetime import datetime, timezone
from urllib.parse import quote

import httpx
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.auth import AuthenticatedUser, require_admin
from app.core.config import get_settings
from app.core.database import get_db
from app.models.candidate import Candidate
from app.models.document import Document
from app.models.job import Job
from app.schemas.admin import (
    AdminAccountRead,
    AdminAccountStatusUpdate,
    AdminOverviewRead,
    RecruiterRequestDecision,
)

router = APIRouter(prefix="/api/admin", tags=["Administration"])
_USERS_PER_PAGE = 100
_MAX_USER_PAGES = 100


def _admin_request(method: str, path: str = "", *, params: dict | None = None, payload: dict | None = None):
    settings = get_settings()
    if not settings.supabase_url or not settings.supabase_service_role_key:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail={
                "code": "ADMIN_SUPABASE_NON_CONFIGURE",
                "message": "La gestion des comptes n'est pas configurée côté serveur.",
            },
        )

    try:
        response = httpx.request(
            method,
            f"{settings.supabase_url.rstrip('/')}/auth/v1/admin/users{path}",
            headers={
                "apikey": settings.supabase_service_role_key,
                "Authorization": f"Bearer {settings.supabase_service_role_key}",
            },
            params=params,
            json=payload,
            timeout=10.0,
        )
    except httpx.HTTPError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail={
                "code": "ADMIN_SUPABASE_INDISPONIBLE",
                "message": "Le service de gestion des comptes est momentanément indisponible.",
            },
        ) from exc

    if response.status_code == status.HTTP_404_NOT_FOUND:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "COMPTE_INTROUVABLE", "message": "Ce compte n'existe pas."},
        )
    if not response.is_success:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail={
                "code": "ADMIN_SUPABASE_ERREUR",
                "message": "Le service de gestion des comptes a refusé la demande.",
            },
        )
    if response.status_code == status.HTTP_204_NO_CONTENT:
        return None
    try:
        return response.json()
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail={
                "code": "ADMIN_SUPABASE_REPONSE_INVALIDE",
                "message": "Le service de gestion des comptes a renvoyé une réponse invalide.",
            },
        ) from exc


def _extract_user(payload: object) -> dict:
    user = payload.get("user") if isinstance(payload, dict) else None
    if not isinstance(user, dict) and isinstance(payload, dict):
        user = payload
    if not isinstance(user, dict) or not isinstance(user.get("id"), str):
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail={
                "code": "ADMIN_SUPABASE_REPONSE_INVALIDE",
                "message": "Le service de gestion des comptes a renvoyé un compte invalide.",
            },
        )
    return user


def _get_user(user_id: str) -> dict:
    payload = _admin_request("GET", f"/{quote(user_id, safe='')}")
    return _extract_user(payload)


def _list_users() -> list[dict]:
    users: list[dict] = []
    for page in range(1, _MAX_USER_PAGES + 1):
        payload = _admin_request(
            "GET",
            params={"page": page, "per_page": _USERS_PER_PAGE},
        )
        page_users = payload.get("users") if isinstance(payload, dict) else None
        if not isinstance(page_users, list) or any(not isinstance(user, dict) for user in page_users):
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail={
                    "code": "ADMIN_SUPABASE_REPONSE_INVALIDE",
                    "message": "Le service de gestion des comptes a renvoyé une liste invalide.",
                },
            )
        users.extend(page_users)
        if len(page_users) < _USERS_PER_PAGE:
            return users
    raise HTTPException(
        status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
        detail={
            "code": "ADMIN_LISTE_TROP_VOLUMINEUSE",
            "message": "La liste des comptes dépasse la limite de consultation autorisée.",
        },
    )


def _metadata(user: dict, key: str) -> dict:
    value = user.get(key)
    return value if isinstance(value, dict) else {}


def _is_email_confirmed(user: dict) -> bool:
    return bool(user.get("email_confirmed_at") or user.get("confirmed_at"))


def _is_active(user: dict) -> bool:
    if _metadata(user, "app_metadata").get("account_status") == "suspended":
        return False
    banned_until = user.get("banned_until")
    if not banned_until:
        return True
    try:
        expiration = datetime.fromisoformat(str(banned_until).replace("Z", "+00:00"))
    except ValueError:
        return False
    if expiration.tzinfo is None:
        expiration = expiration.replace(tzinfo=timezone.utc)
    return expiration <= datetime.now(timezone.utc)


def _request_status(user: dict) -> str | None:
    app_metadata = _metadata(user, "app_metadata")
    user_metadata = _metadata(user, "user_metadata")
    status_value = app_metadata.get("recruiter_request_status")
    if status_value in {"pending", "approved", "rejected"}:
        return status_value
    if user_metadata.get("requested_role") == "recruiter":
        return "pending"
    return None


def _serialize_user(user: dict) -> dict:
    app_metadata = _metadata(user, "app_metadata")
    user_metadata = _metadata(user, "user_metadata")
    trusted_role = app_metadata.get("role")
    request_status = _request_status(user)
    if trusted_role in {"admin", "recruiter"}:
        role = trusted_role
    elif request_status == "rejected":
        role = "recruiter_rejected"
    elif user_metadata.get("requested_role") == "recruiter":
        role = "recruiter_pending"
    else:
        role = "candidate"
    return {
        "id": user["id"],
        "email": user.get("email"),
        "full_name": user_metadata.get("display_name", ""),
        "phone": user_metadata.get("phone", ""),
        "company_name": user_metadata.get("company_name", ""),
        "industry": user_metadata.get("industry", ""),
        "company_website": user_metadata.get("company_website", ""),
        "role": role,
        "request_status": request_status,
        "email_confirmed": _is_email_confirmed(user),
        "is_active": _is_active(user),
        "created_at": user.get("created_at"),
        "last_sign_in_at": user.get("last_sign_in_at"),
    }


def _is_pending_recruiter_request(user: dict) -> bool:
    return (
        _metadata(user, "user_metadata").get("requested_role") == "recruiter"
        and _metadata(user, "app_metadata").get("role") not in {"admin", "recruiter"}
        and _request_status(user) != "rejected"
    )


def _require_recruiter_request(user: dict) -> None:
    if not _is_pending_recruiter_request(user):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "code": "DEMANDE_RECRUTEUR_NON_EN_ATTENTE",
                "message": "Cette demande n'est pas en attente de décision.",
            },
        )


def _updated_user(user_id: str, attributes: dict) -> dict:
    payload = _admin_request("PUT", f"/{quote(user_id, safe='')}", payload=attributes)
    return _extract_user(payload)


@router.get(
    "/overview",
    response_model=AdminOverviewRead,
    dependencies=[Depends(require_admin)],
)
def admin_overview(
    db: Session = Depends(get_db),
):
    users = _list_users()
    serialized = [_serialize_user(user) for user in users]
    candidate_counts = (
        select(Candidate.job_id, func.count(Candidate.id).label("candidate_count"))
        .group_by(Candidate.job_id)
        .subquery()
    )
    recent_jobs = db.execute(
        select(Job, func.coalesce(candidate_counts.c.candidate_count, 0))
        .outerjoin(candidate_counts, candidate_counts.c.job_id == Job.id)
        .order_by(Job.created_at.desc())
        .limit(5)
    ).all()
    document_counts = (
        select(Document.candidate_id, func.count(Document.id).label("document_count"))
        .group_by(Document.candidate_id)
        .subquery()
    )
    recent_applications = db.execute(
        select(Candidate, Job, func.coalesce(document_counts.c.document_count, 0))
        .join(Job, Candidate.job_id == Job.id)
        .outerjoin(document_counts, document_counts.c.candidate_id == Candidate.id)
        .order_by(Candidate.created_at.desc())
        .limit(5)
    ).all()
    return {
        "accounts_total": len(serialized),
        "candidate_accounts": sum(user["role"] == "candidate" for user in serialized),
        "recruiter_accounts": sum(user["role"] == "recruiter" for user in serialized),
        "admin_accounts": sum(user["role"] == "admin" for user in serialized),
        "suspended_accounts": sum(not user["is_active"] for user in serialized),
        "pending_recruiter_requests": sum(_is_pending_recruiter_request(user) for user in users),
        "total_jobs": db.scalar(select(func.count()).select_from(Job)) or 0,
        "total_applications": db.scalar(select(func.count()).select_from(Candidate)) or 0,
        "recent_jobs": [
            {
                "id": job.id,
                "title": job.title,
                "organization": job.organization,
                "status": job.status,
                "candidate_count": candidate_count,
                "created_at": job.created_at,
            }
            for job, candidate_count in recent_jobs
        ],
        "recent_applications": [
            {
                "id": candidate.id,
                "candidate_reference": candidate.candidate_reference,
                "display_name": candidate.display_name,
                "job_id": job.id,
                "job_title": job.title,
                "job_organization": job.organization,
                "application_status": candidate.application_status,
                "document_count": document_count,
                "created_at": candidate.created_at,
                "submitted_at": candidate.submitted_at,
            }
            for candidate, job, document_count in recent_applications
        ],
    }


@router.get(
    "/accounts",
    response_model=list[AdminAccountRead],
    dependencies=[Depends(require_admin)],
)
def list_admin_accounts():
    return [_serialize_user(user) for user in _list_users()]


@router.patch("/accounts/{user_id}/status", response_model=AdminAccountRead)
def update_account_status(
    user_id: str,
    payload: AdminAccountStatusUpdate,
    admin: AuthenticatedUser = Depends(require_admin),
):
    user = _get_user(user_id)
    if user_id == admin.id or _metadata(user, "app_metadata").get("role") == "admin":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "code": "COMPTE_ADMIN_PROTEGE",
                "message": "Un compte administrateur ne peut pas être suspendu depuis cette page.",
            },
        )
    app_metadata = _metadata(user, "app_metadata").copy()
    app_metadata["account_status"] = "active" if payload.is_active else "suspended"
    updated = _updated_user(
        user_id,
        {
            "app_metadata": app_metadata,
            "ban_duration": "none" if payload.is_active else "876000h",
        },
    )
    return _serialize_user(updated)


@router.get(
    "/recruiter-requests",
    response_model=list[AdminAccountRead],
    dependencies=[Depends(require_admin)],
)
def list_recruiter_requests():
    users = [user for user in _list_users() if _is_pending_recruiter_request(user)]
    users.sort(key=lambda user: str(user.get("created_at") or ""), reverse=True)
    return [_serialize_user(user) for user in users]


@router.post("/recruiter-requests/{user_id}/approve", response_model=AdminAccountRead)
def approve_recruiter_request(
    user_id: str,
    admin: AuthenticatedUser = Depends(require_admin),
):
    user = _get_user(user_id)
    _require_recruiter_request(user)
    if not _is_email_confirmed(user):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "code": "EMAIL_NON_CONFIRME",
                "message": "Le candidat recruteur doit confirmer son adresse e-mail avant l'approbation.",
            },
        )
    app_metadata = _metadata(user, "app_metadata").copy()
    app_metadata.update(
        {
            "role": "recruiter",
            "recruiter_request_status": "approved",
            "recruiter_reviewed_by": admin.id,
            "recruiter_reviewed_at": datetime.now(timezone.utc).isoformat(),
        }
    )
    return _serialize_user(_updated_user(user_id, {"app_metadata": app_metadata}))


@router.post("/recruiter-requests/{user_id}/reject", response_model=AdminAccountRead)
def reject_recruiter_request(
    user_id: str,
    payload: RecruiterRequestDecision,
    admin: AuthenticatedUser = Depends(require_admin),
):
    user = _get_user(user_id)
    _require_recruiter_request(user)
    app_metadata = _metadata(user, "app_metadata").copy()
    app_metadata.update(
        {
            "recruiter_request_status": "rejected",
            "recruiter_reviewed_by": admin.id,
            "recruiter_reviewed_at": datetime.now(timezone.utc).isoformat(),
            "recruiter_request_reason": payload.reason,
        }
    )
    return _serialize_user(_updated_user(user_id, {"app_metadata": app_metadata}))
