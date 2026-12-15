"""Points d'entrée REST de l'assistant conversationnel RAG."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.auth import AuthenticatedUser, require_recruiter
from app.core.database import get_db
from app.models.candidate import Candidate
from app.models.conversation import AssistantConversation
from app.models.job import Job
from app.schemas.assistant import ChatRequest, ChatResponse, ConversationRead
from app.services.gemini_service import GeminiError
from app.services.rag_service import RagError, answer_question

router = APIRouter(prefix="/api/assistant", tags=["Assistant IA"])


@router.post("/chat", response_model=ChatResponse)
async def chat(
    payload: ChatRequest,
    db: Session = Depends(get_db),
    user: AuthenticatedUser = Depends(require_recruiter),
) -> ChatResponse:
    job = db.scalar(select(Job).where(Job.id == payload.job_id, Job.owner_id == user.id))
    if not job:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "OFFRE_INTROUVABLE", "message": "Cette offre d'emploi n'existe pas."},
        )

    candidate = db.scalar(
        select(Candidate)
        .join(Job, Candidate.job_id == Job.id)
        .where(Candidate.id == payload.candidate_id, Job.owner_id == user.id)
    )
    if not candidate:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "CANDIDATURE_INTROUVABLE", "message": "Cette candidature n'existe pas."},
        )

    if candidate.job_id != job.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={
                "code": "ACCES_REFUSE",
                "message": "Cette candidature n'appartient pas à l'offre sélectionnée.",
            },
        )

    if not any(document.processing_status == "traite" for document in candidate.documents):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "code": "AUCUN_DOCUMENT_TRAITE",
                "message": (
                    "Aucun document prêt n'est disponible pour cette candidature. "
                    "Importez un CV et attendez la fin de son traitement avant d'interroger l'assistant."
                ),
            },
        )

    try:
        return await answer_question(
            db,
            candidate,
            payload.question.strip(),
            payload.top_k,
            payload.history_since,
        )
    except GeminiError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail={"code": "GEMINI_INDISPONIBLE", "message": exc.message},
        ) from exc
    except RagError as exc:
        raise HTTPException(
            status_code=exc.status_code,
            detail={"code": "ERREUR_ASSISTANT", "message": exc.message},
        ) from exc


@router.get("/conversations", response_model=list[ConversationRead])
def list_conversations(
    candidate_id: str | None = Query(default=None),
    limit: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
    user: AuthenticatedUser = Depends(require_recruiter),
) -> list[ConversationRead]:
    statement = (
        select(AssistantConversation)
        .join(Job, AssistantConversation.job_id == Job.id)
        .where(Job.owner_id == user.id)
        .order_by(AssistantConversation.created_at.desc())
    )
    if candidate_id:
        statement = statement.where(AssistantConversation.candidate_id == candidate_id)
    conversations = db.scalars(statement.limit(limit)).all()
    return [ConversationRead.model_validate(item) for item in conversations]
