"""Schémas Pydantic liés aux offres d'emploi."""

from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator


def _clean_criteria(values: list[str]) -> list[str]:
    cleaned: list[str] = []
    for value in values:
        item = value.strip()
        if item and item not in cleaned:
            cleaned.append(item)
    return cleaned


class JobBase(BaseModel):
    title: str = Field(min_length=2, max_length=255)
    organization: str = Field(min_length=2, max_length=255)
    description: str = Field(default="", max_length=20000)
    required_criteria: list[str] = Field(default_factory=list)
    preferred_criteria: list[str] = Field(default_factory=list)
    status: str = Field(default="ouverte", max_length=32)
    responsibilities: str = Field(default="", max_length=20000)
    department: str = Field(default="", max_length=255)
    category: str = Field(default="", max_length=255)
    location: str = Field(default="", max_length=255)
    workplace_type: str = Field(default="on_site", max_length=32)
    employment_type: str = Field(default="full_time", max_length=32)
    experience_level: str = Field(default="", max_length=32)
    salary_min: float | None = None
    salary_max: float | None = None
    salary_currency: str = Field(default="EUR", max_length=8)
    positions: int = Field(default=1, ge=1, le=1000)
    application_deadline: datetime | None = None
    application_questions: list[dict] = Field(default_factory=list)

    @field_validator("required_criteria", "preferred_criteria")
    @classmethod
    def validate_criteria(cls, value: list[str]) -> list[str]:
        return _clean_criteria(value)

    @field_validator("status")
    @classmethod
    def validate_status(cls, value: str) -> str:
        allowed = {"ouverte", "en_pause", "cloturee"}
        if value not in allowed:
            raise ValueError("Statut d'offre invalide.")
        return value


class JobCreate(JobBase):
    pass


class JobUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=2, max_length=255)
    organization: str | None = Field(default=None, min_length=2, max_length=255)
    description: str | None = Field(default=None, max_length=20000)
    required_criteria: list[str] | None = None
    preferred_criteria: list[str] | None = None
    status: str | None = None
    responsibilities: str | None = None
    department: str | None = None
    category: str | None = None
    location: str | None = None
    workplace_type: str | None = None
    employment_type: str | None = None
    experience_level: str | None = None
    salary_min: float | None = None
    salary_max: float | None = None
    salary_currency: str | None = None
    positions: int | None = Field(default=None, ge=1, le=1000)
    application_deadline: datetime | None = None
    application_questions: list[dict] | None = None

    @field_validator("required_criteria", "preferred_criteria")
    @classmethod
    def validate_criteria(cls, value: list[str] | None) -> list[str] | None:
        return _clean_criteria(value) if value is not None else None

    @field_validator("status")
    @classmethod
    def validate_status(cls, value: str | None) -> str | None:
        if value is not None and value not in {"ouverte", "en_pause", "cloturee"}:
            raise ValueError("Statut d'offre invalide.")
        return value


class JobRead(JobBase):
    id: str
    created_at: datetime
    updated_at: datetime
    candidate_count: int = 0
    document_count: int = 0

    model_config = ConfigDict(from_attributes=True)


class JobSuggestionRequest(BaseModel):
    title: str = Field(min_length=2, max_length=255)
    organization: str = Field(default="", max_length=255)
    description: str = Field(default="", max_length=20000)


class JobSuggestionResponse(BaseModel):
    required_criteria: list[str] = Field(default_factory=list)
    preferred_criteria: list[str] = Field(default_factory=list)
    notice: str = "Suggestions générées par IA. Elles doivent être relues, modifiées et confirmées par un recruteur humain."
    human_validation_required: bool = True
