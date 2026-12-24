"""Profile and notification endpoints."""

from __future__ import annotations

import json
from datetime import datetime, timezone

from fastapi import APIRouter, Depends
from sqlalchemy import select, func
from sqlalchemy.orm import Session

from app.core.auth import AuthenticatedUser, get_current_user, require_candidate, require_recruiter
from app.core.database import get_db
from app.models.profile import Profile
from app.models.notification import Notification
from app.schemas.profile import ProfileRead, ProfileUpdate
from app.schemas.notification import NotificationRead

candidate_router = APIRouter(prefix="/api/candidate", tags=["Profil candidat"])
recruiter_router = APIRouter(prefix="/api/recruiter", tags=["Profil recruteur"])
notification_router = APIRouter(prefix="/api/notifications", tags=["Notifications"])


def _parse_list(value: str) -> list:
    try:
        parsed = json.loads(value or "[]")
        return parsed if isinstance(parsed, list) else []
    except json.JSONDecodeError:
        return []


def _parse_dict(value: str) -> dict:
    try:
        parsed = json.loads(value or "{}")
        return parsed if isinstance(parsed, dict) else {}
    except json.JSONDecodeError:
        return {}


def serialize(profile: Profile) -> dict:
    return {
        "id": profile.id,
        "role": profile.role,
        "full_name": profile.full_name,
        "email": profile.email,
        "phone": profile.phone,
        "avatar_path": profile.avatar_path,
        "preferred_theme": profile.preferred_theme,
        "headline": profile.headline,
        "location": profile.location,
        "biography": profile.biography,
        "linkedin_url": profile.linkedin_url,
        "portfolio_url": profile.portfolio_url,
        "website_url": profile.website_url,
        "skills": _parse_list(profile.skills),
        "experience": _parse_list(profile.experience),
        "education": _parse_list(profile.education),
        "certifications": _parse_list(profile.certifications),
        "languages": _parse_list(profile.languages),
        "company_name": profile.company_name,
        "company_description": profile.company_description,
        "company_website": profile.company_website,
        "industry": profile.industry,
        "company_size": profile.company_size,
        "company_location": profile.company_location,
        "notification_preferences": _parse_dict(profile.notification_preferences),
        "created_at": profile.created_at,
        "updated_at": profile.updated_at,
    }


def _get_profile(db: Session, user: AuthenticatedUser) -> Profile:
    profile = db.get(Profile, user.id)
    if profile is None:
        profile = Profile(id=user.id, role=user.role, email=user.email)
        db.add(profile)
        db.commit()
        db.refresh(profile)
    return profile


@candidate_router.get("/profile", response_model=ProfileRead)
def get_candidate_profile(db: Session = Depends(get_db), user: AuthenticatedUser = Depends(require_candidate)):
    return serialize(_get_profile(db, user))


@candidate_router.put("/profile", response_model=ProfileRead)
def update_candidate_profile(payload: ProfileUpdate, db: Session = Depends(get_db), user: AuthenticatedUser = Depends(require_candidate)):
    profile = _get_profile(db, user)
    _apply_profile_updates(profile, payload)
    db.commit()
    db.refresh(profile)
    return serialize(profile)


@recruiter_router.get("/profile", response_model=ProfileRead)
def get_recruiter_profile(db: Session = Depends(get_db), user: AuthenticatedUser = Depends(require_recruiter)):
    return serialize(_get_profile(db, user))


@recruiter_router.put("/profile", response_model=ProfileRead)
def update_recruiter_profile(payload: ProfileUpdate, db: Session = Depends(get_db), user: AuthenticatedUser = Depends(require_recruiter)):
    profile = _get_profile(db, user)
    _apply_profile_updates(profile, payload)
    db.commit()
    db.refresh(profile)
    return serialize(profile)


def _apply_profile_updates(profile: Profile, payload: ProfileUpdate) -> None:
    list_fields = ("skills", "experience", "education", "certifications", "languages")
    scalar_fields = (
        "full_name", "email", "phone", "preferred_theme", "headline", "location",
        "biography", "linkedin_url", "portfolio_url", "website_url", "company_name",
        "company_description", "company_website", "industry", "company_size",
        "company_location",
    )
    for field_name in scalar_fields:
        value = getattr(payload, field_name)
        if value is not None:
            setattr(profile, field_name, value)
    for field_name in list_fields:
        value = getattr(payload, field_name)
        if value is not None:
            setattr(profile, field_name, json.dumps(value, ensure_ascii=False))
    if payload.notification_preferences is not None:
        profile.notification_preferences = json.dumps(payload.notification_preferences, ensure_ascii=False)
    profile.updated_at = datetime.now(timezone.utc)


@notification_router.get("", response_model=list[NotificationRead])
def list_notifications(db: Session = Depends(get_db), user: AuthenticatedUser = Depends(get_current_user)):
    notifications = db.scalars(
        select(Notification).where(Notification.recipient_id == user.id).order_by(Notification.created_at.desc()).limit(100)
    ).all()
    return notifications


@notification_router.get("/unread-count")
def unread_count(db: Session = Depends(get_db), user: AuthenticatedUser = Depends(get_current_user)):
    count = db.scalar(
        select(func.count(Notification.id)).where(
            Notification.recipient_id == user.id,
            Notification.read_at.is_(None),
        )
    ) or 0
    return {"count": count}


@notification_router.patch("/{notification_id}/read", response_model=NotificationRead)
def mark_notification_read(notification_id: str, db: Session = Depends(get_db), user: AuthenticatedUser = Depends(get_current_user)):
    notification = db.scalar(select(Notification).where(
        Notification.id == notification_id,
        Notification.recipient_id == user.id,
    ))
    if notification is None:
        from fastapi import HTTPException, status
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail={"code": "NOTIFICATION_INTROUVABLE", "message": "Cette notification n'existe pas."})
    notification.read_at = notification.read_at or datetime.now(timezone.utc)
    db.commit()
    db.refresh(notification)
    return notification


@notification_router.post("/read-all")
def mark_all_read(db: Session = Depends(get_db), user: AuthenticatedUser = Depends(get_current_user)):
    notifications = db.scalars(select(Notification).where(
        Notification.recipient_id == user.id,
        Notification.read_at.is_(None),
    ).limit(1000)).all()
    now = datetime.now(timezone.utc)
    for notification in notifications:
        notification.read_at = now
    db.commit()
    return {"count": len(notifications)}
