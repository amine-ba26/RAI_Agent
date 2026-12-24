"""Recruiter and candidate application endpoints."""

from __future__ import annotations

from pathlib import Path
import json
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.auth import AuthenticatedUser, get_current_user, require_candidate, require_recruiter
from app.core.database import get_db
from app.models.candidate import Candidate
from app.models.document import Document
from app.models.job import Job
from app.models.notification import Notification, ApplicationStatusHistory
from app.schemas.assistant import CandidateAnalysis
from app.schemas.candidate import (
    CandidateCreate,
    CandidateDetail,
    CandidateRead,
    CandidateStatusUpdate,
)
from app.schemas.document import DocumentRead
from app.services.analysis_service import analyze_candidate
from app.services.document_service import build_candidate_reference
from app.services.vector_store import get_vector_store

router = APIRouter(prefix="/api", tags=["Candidatures"])
candidate_router = APIRouter(prefix="/api/candidate", tags=["Espace candidat"])


def _processing_status(documents: list[Document]) -> str:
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


def serialize_candidate(candidate: Candidate) -> CandidateRead:
    documents = candidate.documents
    try:
        answers = json.loads(candidate.application_answers or "{}")
        if not isinstance(answers, dict):
            answers = {}
    except json.JSONDecodeError:
        answers = {}
    return CandidateRead(
        id=candidate.id,
        job_id=candidate.job_id,
        candidate_reference=candidate.candidate_reference,
        display_name=candidate.display_name,
        application_status=candidate.application_status,
        created_at=candidate.created_at,
        submitted_at=candidate.submitted_at,
        updated_at=candidate.updated_at,
        withdrawn_at=candidate.withdrawn_at,
        application_answers=answers,
        document_count=len(documents),
        processing_status=_processing_status(documents),
        job_title=candidate.job.title,
        job_organization=candidate.job.organization,
    )


def _candidate_query(user: AuthenticatedUser):
    statement = select(Candidate).join(Job, Candidate.job_id == Job.id)
    if user.role == "recruiter":
        return statement.where(Job.owner_id == user.id)
    return statement.where(Candidate.user_id == user.id)


def _get_candidate_or_404(
    db: Session,
    candidate_id: str,
    user: AuthenticatedUser,
) -> Candidate:
    candidate = db.scalar(_candidate_query(user).where(Candidate.id == candidate_id))
    if not candidate:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "CANDIDATURE_INTROUVABLE", "message": "Cette candidature n'existe pas."},
        )
    return candidate


def _get_recruiter_job_or_404(db: Session, job_id: str, user: AuthenticatedUser) -> Job:
    job = db.scalar(select(Job).where(Job.id == job_id, Job.owner_id == user.id))
    if not job:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "OFFRE_INTROUVABLE", "message": "Cette offre d'emploi n'existe pas."},
        )
    return job


@router.post(
    "/jobs/{job_id}/candidates",
    response_model=CandidateRead,
    status_code=status.HTTP_201_CREATED,
)
def create_candidate(
    job_id: str,
    payload: CandidateCreate,
    db: Session = Depends(get_db),
    user: AuthenticatedUser = Depends(get_current_user),
) -> CandidateRead:
    if user.role == "recruiter":
        job = _get_recruiter_job_or_404(db, job_id, user)
        candidate_user_id = None
    else:
        job = db.scalar(select(Job).where(Job.id == job_id, Job.status == "ouverte"))
        if not job:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail={"code": "OFFRE_INTROUVABLE", "message": "Cette offre n'est pas disponible."},
            )
        existing = db.scalar(
            select(Candidate).where(
                Candidate.job_id == job_id,
                Candidate.user_id == user.id,
            )
        )
        if existing:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail={
                    "code": "CANDIDATURE_EXISTANTE",
                    "message": "Vous avez déjà envoyé une candidature pour cette offre.",
                },
            )
        candidate_user_id = user.id

    reference = build_candidate_reference(db, job.id)
    candidate = Candidate(
        job_id=job.id,
        user_id=candidate_user_id,
        candidate_reference=reference,
        display_name=(payload.display_name or "").strip() or None,
        application_status="pending",
        application_answers=json.dumps(payload.application_answers, ensure_ascii=False),
    )
    db.add(candidate)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        if candidate_user_id:
            existing = db.scalar(
                select(Candidate).where(
                    Candidate.job_id == job.id,
                    Candidate.user_id == candidate_user_id,
                )
            )
            if existing:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail={
                        "code": "CANDIDATURE_EXISTANTE",
                        "message": "Vous avez déjà envoyé une candidature pour cette offre.",
                    },
                ) from exc
        raise
    db.refresh(candidate)
    return serialize_candidate(candidate)


@router.get("/jobs/{job_id}/candidates", response_model=list[CandidateRead])
def list_candidates(
    job_id: str,
    db: Session = Depends(get_db),
    user: AuthenticatedUser = Depends(require_recruiter),
) -> list[CandidateRead]:
    _get_recruiter_job_or_404(db, job_id, user)
    candidates = db.scalars(
        select(Candidate)
        .where(Candidate.job_id == job_id, Candidate.documents.any())
        .order_by(Candidate.created_at.desc())
    ).all()
    return [serialize_candidate(candidate) for candidate in candidates]


@router.get("/candidates", response_model=list[CandidateRead])
def list_all_candidates(
    job_id: str | None = None,
    db: Session = Depends(get_db),
    user: AuthenticatedUser = Depends(require_recruiter),
) -> list[CandidateRead]:
    statement = _candidate_query(user).order_by(Candidate.created_at.desc())
    statement = statement.where(Candidate.documents.any())
    if job_id:
        statement = statement.where(Candidate.job_id == job_id)
    candidates = db.scalars(statement).all()
    return [serialize_candidate(candidate) for candidate in candidates]


@candidate_router.get("/applications", response_model=list[CandidateRead])
def list_my_applications(
    db: Session = Depends(get_db),
    user: AuthenticatedUser = Depends(require_candidate),
) -> list[CandidateRead]:
    candidates = db.scalars(
        _candidate_query(user)
        .where(Candidate.documents.any())
        .order_by(Candidate.created_at.desc())
    ).all()
    return [serialize_candidate(candidate) for candidate in candidates]


@router.get("/candidates/{candidate_id}", response_model=CandidateDetail)
def get_candidate(
    candidate_id: str,
    db: Session = Depends(get_db),
    user: AuthenticatedUser = Depends(get_current_user),
) -> CandidateDetail:
    candidate = _get_candidate_or_404(db, candidate_id, user)
    job = candidate.job
    documents = sorted(candidate.documents, key=lambda item: item.created_at, reverse=True)
    return CandidateDetail(
        id=candidate.id,
        job_id=candidate.job_id,
        candidate_reference=candidate.candidate_reference,
        display_name=candidate.display_name,
        application_status=candidate.application_status,
        created_at=candidate.created_at,
        document_count=len(documents),
        processing_status=_processing_status(documents),
        job_title=job.title,
        job_organization=job.organization,
        documents=[DocumentRead.model_validate(document) for document in documents],
    )


@router.patch("/candidates/{candidate_id}/status", response_model=CandidateRead)
def update_candidate_status(
    candidate_id: str,
    payload: CandidateStatusUpdate,
    db: Session = Depends(get_db),
    user: AuthenticatedUser = Depends(require_recruiter),
) -> CandidateRead:
    candidate = _get_candidate_or_404(db, candidate_id, user)
    previous = candidate.application_status
    if payload.status in {"accepted", "rejected"} and previous in {"accepted", "rejected"}:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={"code": "DECISION_FINALE", "message": "Une décision finale ne peut pas être modifiée."},
        )
    candidate.application_status = payload.status
    candidate.updated_at = datetime.now(timezone.utc)
    db.add(ApplicationStatusHistory(
        application_id=candidate.id,
        actor_id=user.id,
        previous_status=previous,
        new_status=payload.status,
        reason=payload.reason,
    ))
    if candidate.user_id:
        labels = {
            "accepted": ("Candidature acceptée", "Votre candidature a été acceptée."),
            "rejected": ("Candidature non retenue", "Votre candidature n'a pas été retenue."),
            "under_review": ("Candidature en cours d'examen", "Votre candidature est maintenant en cours d'examen."),
        }
        if payload.status in labels:
            title, message = labels[payload.status]
            db.add(Notification(
                recipient_id=candidate.user_id,
                actor_id=user.id,
                application_id=candidate.id,
                job_id=candidate.job_id,
                notification_type=f"application_{payload.status}",
                title=title,
                message=message,
            ))
    db.commit()
    db.refresh(candidate)
    return serialize_candidate(candidate)


@router.delete(
    "/candidates/{candidate_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    response_model=None,
)
def delete_candidate(
    candidate_id: str,
    db: Session = Depends(get_db),
    user: AuthenticatedUser = Depends(get_current_user),
) -> None:
    candidate = _get_candidate_or_404(db, candidate_id, user)
    stored_paths = [document.stored_path for document in candidate.documents]
    get_vector_store().delete_candidate(candidate.id)

    db.delete(candidate)
    db.commit()

    for stored_path in stored_paths:
        path = Path(stored_path)
        if path.exists():
            path.unlink()


@candidate_router.patch("/{candidate_id}", response_model=CandidateRead)
def update_application_draft(
    candidate_id: str,
    payload: CandidateCreate,
    db: Session = Depends(get_db),
    user: AuthenticatedUser = Depends(require_candidate),
) -> CandidateRead:
    candidate = _get_candidate_or_404(db, candidate_id, user)
    if candidate.application_status not in {"draft", "pending"}:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={"code": "CANDIDATURE_VERROUILLEE", "message": "Une candidature envoyée ne peut pas être remplacée silencieusement."},
        )
    candidate.display_name = (payload.display_name or candidate.display_name or "").strip() or None
    candidate.application_answers = json.dumps(payload.application_answers, ensure_ascii=False)
    candidate.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(candidate)
    return serialize_candidate(candidate)


@candidate_router.post("/{candidate_id}/submit", response_model=CandidateRead)
def submit_application(
    candidate_id: str,
    payload: CandidateCreate,
    db: Session = Depends(get_db),
    user: AuthenticatedUser = Depends(require_candidate),
) -> CandidateRead:
    candidate = _get_candidate_or_404(db, candidate_id, user)
    if candidate.application_status not in {"draft", "pending"}:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={"code": "CANDIDATURE_DEJA_ENVOYEE", "message": "Cette candidature a déjà été envoyée."},
        )
    processed_resume_id = db.scalar(
        select(Document.id)
        .where(
            Document.candidate_id == candidate.id,
            Document.processing_status == "traite",
        )
        .limit(1)
    )
    if not processed_resume_id:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "code": "CV_REQUIS",
                "message": "Ajoutez un CV traité avant d'envoyer votre candidature.",
            },
        )
    candidate.display_name = (payload.display_name or candidate.display_name or "").strip() or None
    candidate.application_answers = json.dumps(payload.application_answers, ensure_ascii=False)
    candidate.application_status = "submitted"
    candidate.submitted_at = datetime.now(timezone.utc)
    candidate.updated_at = candidate.submitted_at
    db.commit()
    db.refresh(candidate)
    if candidate.user_id:
        db.add(Notification(
            recipient_id=candidate.user_id,
            application_id=candidate.id,
            job_id=candidate.job_id,
            notification_type="application_submitted",
            title="Candidature envoyée",
            message=f"Votre candidature pour « {candidate.job.title} » a été envoyée.",
        ))
        db.commit()
    return serialize_candidate(candidate)


@candidate_router.post("/{candidate_id}/withdraw", response_model=CandidateRead)
def withdraw_application(
    candidate_id: str,
    db: Session = Depends(get_db),
    user: AuthenticatedUser = Depends(require_candidate),
) -> CandidateRead:
    candidate = _get_candidate_or_404(db, candidate_id, user)
    if candidate.application_status in {"accepted", "rejected", "withdrawn"}:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={"code": "RETRAIT_INTERDIT", "message": "Cette candidature ne peut plus être retirée."},
        )
    previous = candidate.application_status
    now = datetime.now(timezone.utc)
    candidate.application_status = "withdrawn"
    candidate.withdrawn_at = now
    candidate.updated_at = now
    db.add(ApplicationStatusHistory(
        application_id=candidate.id,
        actor_id=user.id,
        previous_status=previous,
        new_status="withdrawn",
    ))
    db.commit()
    db.refresh(candidate)
    return serialize_candidate(candidate)


@router.post("/candidates/{candidate_id}/analyze", response_model=CandidateAnalysis)
async def analyze(
    candidate_id: str,
    db: Session = Depends(get_db),
    user: AuthenticatedUser = Depends(require_recruiter),
) -> CandidateAnalysis:
    candidate = _get_candidate_or_404(db, candidate_id, user)
    if not candidate.documents:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "code": "AUCUN_DOCUMENT",
                "message": "Importez au moins un document traité avant de lancer l'analyse.",
            },
        )
    processed = [doc for doc in candidate.documents if doc.processing_status == "traite"]
    if not processed:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "code": "AUCUN_DOCUMENT_TRAITE",
                "message": (
                    "Aucun document indexé n'est disponible. Vérifiez le statut des documents "
                    "ou relancez leur traitement."
                ),
            },
        )
    return await analyze_candidate(db, candidate)
