"""Données réelles du tableau de bord (aucune statistique fictive)."""

from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.auth import AuthenticatedUser, require_recruiter
from app.core.database import get_db
from app.models.candidate import Candidate
from app.models.conversation import AssistantConversation
from app.models.document import Document
from app.models.job import Job
from app.services.gemini_service import GeminiService
from app.services.llm_service import OllamaService
from app.services.vector_store import get_vector_store

router = APIRouter(prefix="/api", tags=["Tableau de bord"])


def _candidate_status(candidate: Candidate) -> str:
    documents = candidate.documents
    if not documents:
        return "aucun_document"
    statuses = {document.processing_status for document in documents}
    if "en_traitement" in statuses:
        return "en_traitement"
    if statuses == {"traite"}:
        return "traite"
    if "echec" in statuses and "traite" in statuses:
        return "partiel"
    if "echec" in statuses:
        return "echec"
    return "en_attente"


@router.get("/dashboard")
async def dashboard(
    db: Session = Depends(get_db),
    user: AuthenticatedUser = Depends(require_recruiter),
) -> dict:
    job_owner = Job.owner_id == user.id
    total_jobs = int(db.scalar(select(func.count(Job.id)).where(job_owner)) or 0)
    total_candidates = int(
        db.scalar(
            select(func.count(Candidate.id))
            .join(Job, Candidate.job_id == Job.id)
            .where(job_owner)
        )
        or 0
    )
    total_documents = int(
        db.scalar(
            select(func.count(Document.id))
            .join(Candidate, Document.candidate_id == Candidate.id)
            .join(Job, Candidate.job_id == Job.id)
            .where(job_owner)
        )
        or 0
    )
    processed_documents = int(
        db.scalar(
            select(func.count(Document.id))
            .join(Candidate, Document.candidate_id == Candidate.id)
            .join(Job, Candidate.job_id == Job.id)
            .where(job_owner, Document.processing_status == "traite")
        )
        or 0
    )
    total_conversations = int(
        db.scalar(
            select(func.count(AssistantConversation.id))
            .join(Job, AssistantConversation.job_id == Job.id)
            .where(job_owner)
        )
        or 0
    )

    recent_jobs = db.scalars(
        select(Job).where(job_owner).order_by(Job.created_at.desc()).limit(5)
    ).all()
    recent_candidates = db.execute(
        select(Candidate, Job)
        .join(Job, Candidate.job_id == Job.id)
        .where(job_owner)
        .order_by(Candidate.created_at.desc())
        .limit(5)
    ).all()
    recent_documents = db.execute(
        select(Document, Candidate, Job)
        .join(Candidate, Document.candidate_id == Candidate.id)
        .join(Job, Candidate.job_id == Job.id)
        .where(job_owner)
        .order_by(Document.created_at.desc())
        .limit(6)
    ).all()
    recent_conversations = db.scalars(
        select(AssistantConversation)
        .join(Job, AssistantConversation.job_id == Job.id)
        .where(job_owner)
        .order_by(AssistantConversation.created_at.desc())
        .limit(5)
    ).all()

    recent_jobs_payload = []
    for job in recent_jobs:
        candidate_count = int(
            db.scalar(select(func.count(Candidate.id)).where(Candidate.job_id == job.id)) or 0
        )
        document_count = int(
            db.scalar(
                select(func.count(Document.id))
                .join(Candidate, Document.candidate_id == Candidate.id)
                .where(Candidate.job_id == job.id)
            )
            or 0
        )
        recent_jobs_payload.append(
            {
                "id": job.id,
                "title": job.title,
                "organization": job.organization,
                "status": job.status,
                "created_at": job.created_at,
                "candidate_count": candidate_count,
                "document_count": document_count,
            }
        )

    activities: list[dict] = []
    for job in recent_jobs[:3]:
        activities.append(
            {
                "type": "offre",
                "label": f"Offre créée : {job.title}",
                "detail": job.organization,
                "date": job.created_at,
            }
        )
    for document, candidate, job in recent_documents[:3]:
        activities.append(
            {
                "type": "document",
                "label": f"CV importé : {document.filename}",
                "detail": f"{candidate.candidate_reference} · {job.title}",
                "date": document.created_at,
            }
        )
    for conversation in recent_conversations[:2]:
        activities.append(
            {
                "type": "assistant",
                "label": "Question posée à l'assistant",
                "detail": conversation.question[:120],
                "date": conversation.created_at,
            }
        )
    activities.sort(key=lambda item: item["date"], reverse=True)

    gemini_status = await GeminiService().get_status()
    embedding_status = await OllamaService().get_status()
    vector_store = get_vector_store()

    return {
        "metrics": {
            "total_jobs": total_jobs,
            "total_candidates": total_candidates,
            "total_documents": total_documents,
            "processed_documents": processed_documents,
            "total_conversations": total_conversations,
        },
        "recent_jobs": recent_jobs_payload,
        "recent_candidates": [
            {
                "id": candidate.id,
                "candidate_reference": candidate.candidate_reference,
                "display_name": candidate.display_name,
                "job_id": job.id,
                "job_title": job.title,
                "document_count": len(candidate.documents),
                "processing_status": _candidate_status(candidate),
                "created_at": candidate.created_at,
            }
            for candidate, job in recent_candidates
        ],
        "recent_documents": [
            {
                "id": document.id,
                "filename": document.filename,
                "candidate_id": candidate.id,
                "candidate_reference": candidate.candidate_reference,
                "job_id": job.id,
                "job_title": job.title,
                "processing_status": document.processing_status,
                "created_at": document.created_at,
            }
            for document, candidate, job in recent_documents
        ],
        "activities": activities[:8],
        "services": {
            "assistant_available": gemini_status.get("available", False),
            "embedding_service_available": embedding_status.get("ready", False),
            "chroma_available": vector_store.heartbeat() is not None,
        },
        "responsible_ai": {
            "automatic_ranking": False,
            "automatic_scoring": False,
            "automatic_decision": False,
            "human_validation_required": True,
            "sensitive_criteria_blocked": True,
        },
    }
