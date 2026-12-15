"""Schémas Pydantic de l'assistant RAG et de l'analyse par preuves."""

from __future__ import annotations

from datetime import datetime
from enum import Enum

from pydantic import BaseModel, ConfigDict, Field


class EvidenceStatus(str, Enum):
    EVIDENCE_FOUND = "EVIDENCE_FOUND"
    NOT_MENTIONED = "NOT_MENTIONED"
    UNCERTAIN = "UNCERTAIN"


class SourceCitation(BaseModel):
    document_name: str
    page: int | None = None
    page_label: str
    quotation: str | None = None
    explanation: str
    verified: bool = False


class ChatRequest(BaseModel):
    job_id: str
    candidate_id: str
    question: str = Field(min_length=3, max_length=2000)
    top_k: int | None = Field(default=None, ge=1, le=20)
    history_since: datetime | None = None


class ChatResponse(BaseModel):
    answer: str
    sources: list[SourceCitation] = Field(default_factory=list)
    limitations: list[str] = Field(default_factory=list)
    human_validation_required: bool = True
    human_validation_message: str
    model: str
    conversation_id: str | None = None


class CriterionAnalysis(BaseModel):
    criterion: str
    status: EvidenceStatus
    evidence: str | None = None
    source: str | None = None
    page: int | None = None
    page_label: str = "Page non disponible"
    explanation: str


class CandidateAnalysis(BaseModel):
    candidate_reference: str
    job_id: str
    job_title: str
    criteria_analysis: list[CriterionAnalysis] = Field(default_factory=list)
    missing_information: list[str] = Field(default_factory=list)
    uncertain_information: list[str] = Field(default_factory=list)
    limitations: list[str] = Field(default_factory=list)
    human_validation_required: bool = True
    human_validation_message: str
    generated_at: datetime


class ConversationRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    job_id: str
    candidate_id: str
    question: str
    answer: str
    created_at: datetime
