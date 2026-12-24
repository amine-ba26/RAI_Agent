"""Reusable account profiles for candidates and recruiters."""

from __future__ import annotations

import uuid
from datetime import datetime, timezone

from sqlalchemy import DateTime, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


class Profile(Base):
    __tablename__ = "profiles"

    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    role: Mapped[str] = mapped_column(String(32), nullable=False, default="candidate")
    full_name: Mapped[str] = mapped_column(String(255), nullable=False, default="")
    email: Mapped[str | None] = mapped_column(String(255), nullable=True)
    phone: Mapped[str] = mapped_column(String(64), nullable=False, default="")
    avatar_path: Mapped[str | None] = mapped_column(String(512), nullable=True)
    preferred_theme: Mapped[str] = mapped_column(String(16), nullable=False, default="system")
    headline: Mapped[str] = mapped_column(String(255), nullable=False, default="")
    location: Mapped[str] = mapped_column(String(255), nullable=False, default="")
    biography: Mapped[str] = mapped_column(Text, nullable=False, default="")
    linkedin_url: Mapped[str] = mapped_column(String(512), nullable=False, default="")
    portfolio_url: Mapped[str] = mapped_column(String(512), nullable=False, default="")
    website_url: Mapped[str] = mapped_column(String(512), nullable=False, default="")
    skills: Mapped[str] = mapped_column(Text, nullable=False, default="[]")
    experience: Mapped[str] = mapped_column(Text, nullable=False, default="[]")
    education: Mapped[str] = mapped_column(Text, nullable=False, default="[]")
    certifications: Mapped[str] = mapped_column(Text, nullable=False, default="[]")
    languages: Mapped[str] = mapped_column(Text, nullable=False, default="[]")
    company_name: Mapped[str] = mapped_column(String(255), nullable=False, default="")
    company_description: Mapped[str] = mapped_column(Text, nullable=False, default="")
    company_website: Mapped[str] = mapped_column(String(512), nullable=False, default="")
    industry: Mapped[str] = mapped_column(String(255), nullable=False, default="")
    company_size: Mapped[str] = mapped_column(String(64), nullable=False, default="")
    company_location: Mapped[str] = mapped_column(String(255), nullable=False, default="")
    notification_preferences: Mapped[str] = mapped_column(Text, nullable=False, default='{"application_updates":true}')
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=_utcnow, onupdate=_utcnow, nullable=False
    )
