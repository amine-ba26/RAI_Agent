"""Schémas Pydantic liés aux candidatures."""

from __future__ import annotations

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

from app.schemas.document import DocumentRead


class CandidateCreate(BaseModel):
    display_name: str | None = Field(default=None, max_length=255)


class CandidateRead(BaseModel):
    id: str
    job_id: str
    candidate_reference: str
    display_name: str | None = None
    application_status: str = "pending"
    job_title: str | None = None
    job_organization: str | None = None
    created_at: datetime
    document_count: int = 0
    processing_status: str = "aucun_document"

    model_config = ConfigDict(from_attributes=True)


class CandidateDetail(CandidateRead):
    job_title: str
    job_organization: str
    documents: list[DocumentRead] = Field(default_factory=list)


class CandidateStatusUpdate(BaseModel):
    status: Literal["pending", "accepted", "rejected"]
