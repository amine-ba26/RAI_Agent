"""Schémas Pydantic liés aux documents."""

from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel, ConfigDict


class DocumentRead(BaseModel):
    id: str
    candidate_id: str
    filename: str
    document_type: str
    number_of_pages: int
    chunk_count: int
    processing_status: str
    processing_message: str | None = None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)
