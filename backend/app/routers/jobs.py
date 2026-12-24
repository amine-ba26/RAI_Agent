"""Points d'entrée REST de gestion des offres d'emploi."""

from __future__ import annotations

import json
from datetime import datetime, timezone
from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.core.auth import (
    AuthenticatedUser,
    require_candidate,
    require_recruiter,
    require_recruiter_or_admin,
)
from app.core.database import get_db
from app.models.candidate import Candidate
from app.models.document import Document
from app.models.job import Job
from app.schemas.job import (
    JobCreate,
    JobRead,
    JobSuggestionRequest,
    JobSuggestionResponse,
    JobUpdate,
)
from app.services.gemini_service import GeminiError, GeminiService
from app.services.responsible_ai import (
    detect_prohibited_criteria,
    format_violations,
)
from app.services.vector_store import get_vector_store

router = APIRouter(prefix="/api/jobs", tags=["Offres d'emploi"])
candidate_router = APIRouter(prefix="/api/candidate", tags=["Espace candidat"])


def _parse_criteria(raw: str) -> list[str]:
    try:
        parsed = json.loads(raw or "[]")
    except json.JSONDecodeError:
        return []
    return [str(item) for item in parsed] if isinstance(parsed, list) else []


def _job_counts(db: Session, job_id: str) -> tuple[int, int]:
    candidate_count = db.scalar(
        select(func.count(Candidate.id)).where(
            Candidate.job_id == job_id,
            Candidate.documents.any(),
        )
    ) or 0
    document_count = db.scalar(
        select(func.count(Document.id))
        .join(Candidate, Document.candidate_id == Candidate.id)
        .where(Candidate.job_id == job_id)
    ) or 0
    return int(candidate_count), int(document_count)


def serialize_job(db: Session, job: Job) -> JobRead:
    candidate_count, document_count = _job_counts(db, job.id)
    try:
        questions = json.loads(job.application_questions or "[]")
        if not isinstance(questions, list):
            questions = []
    except json.JSONDecodeError:
        questions = []
    return JobRead(
        id=job.id,
        title=job.title,
        organization=job.organization,
        description=job.description,
        required_criteria=_parse_criteria(job.required_criteria),
        preferred_criteria=_parse_criteria(job.preferred_criteria),
        status=job.status,
        responsibilities=job.responsibilities,
        department=job.department,
        category=job.category,
        location=job.location,
        workplace_type=job.workplace_type,
        employment_type=job.employment_type,
        experience_level=job.experience_level,
        salary_min=job.salary_min,
        salary_max=job.salary_max,
        salary_currency=job.salary_currency,
        positions=job.positions,
        application_deadline=job.application_deadline,
        application_questions=questions,
        created_at=job.created_at,
        updated_at=job.updated_at,
        candidate_count=candidate_count,
        document_count=document_count,
    )


def _validate_job_content(title: str, required: list[str], preferred: list[str]) -> None:
    violations = detect_prohibited_criteria([title, *required, *preferred])
    if violations:
        raise HTTPException(
            status_code=422,
            detail={
                "code": "CRITERE_INTERDIT",
                "message": format_violations(violations),
                "violations": [
                    {"terme": item.term, "categorie": item.category, "raison": item.reason}
                    for item in violations
                ],
            },
        )


@router.post("", response_model=JobRead, status_code=status.HTTP_201_CREATED)
def create_job(
    payload: JobCreate,
    db: Session = Depends(get_db),
    user: AuthenticatedUser = Depends(require_recruiter),
) -> JobRead:
    _validate_job_content(payload.title, payload.required_criteria, payload.preferred_criteria)
    job = Job(
        owner_id=user.id,
        title=payload.title.strip(),
        organization=payload.organization.strip(),
        description=payload.description.strip(),
        required_criteria=json.dumps(payload.required_criteria, ensure_ascii=False),
        preferred_criteria=json.dumps(payload.preferred_criteria, ensure_ascii=False),
        status=payload.status,
        responsibilities=payload.responsibilities,
        department=payload.department,
        category=payload.category,
        location=payload.location,
        workplace_type=payload.workplace_type,
        employment_type=payload.employment_type,
        experience_level=payload.experience_level,
        salary_min=payload.salary_min,
        salary_max=payload.salary_max,
        salary_currency=payload.salary_currency,
        positions=payload.positions,
        application_deadline=payload.application_deadline,
        application_questions=json.dumps(payload.application_questions, ensure_ascii=False),
        published_at=datetime.now(timezone.utc) if payload.status == "ouverte" else None,
    )
    db.add(job)
    db.commit()
    db.refresh(job)
    return serialize_job(db, job)


@router.get("", response_model=list[JobRead])
def list_jobs(
    q: str | None = Query(default=None, max_length=200),
    job_status: str | None = Query(default=None, alias="status"),
    db: Session = Depends(get_db),
    user: AuthenticatedUser = Depends(require_recruiter_or_admin),
) -> list[JobRead]:
    statement = select(Job).order_by(Job.created_at.desc())
    if user.role != "admin":
        statement = statement.where(Job.owner_id == user.id)
    if q:
        pattern = f"%{q.strip()}%"
        statement = statement.where(
            or_(Job.title.ilike(pattern), Job.organization.ilike(pattern))
        )
    if job_status:
        statement = statement.where(Job.status == job_status)
    jobs = db.scalars(statement).all()
    return [serialize_job(db, job) for job in jobs]


@router.get("/{job_id}", response_model=JobRead)
def get_job(
    job_id: str,
    db: Session = Depends(get_db),
    user: AuthenticatedUser = Depends(require_recruiter_or_admin),
) -> JobRead:
    statement = select(Job).where(Job.id == job_id)
    if user.role != "admin":
        statement = statement.where(Job.owner_id == user.id)
    job = db.scalar(statement)
    if not job:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "OFFRE_INTROUVABLE", "message": "Cette offre d'emploi n'existe pas."},
        )
    return serialize_job(db, job)


@router.put("/{job_id}", response_model=JobRead)
def update_job(
    job_id: str,
    payload: JobUpdate,
    db: Session = Depends(get_db),
    user: AuthenticatedUser = Depends(require_recruiter),
) -> JobRead:
    job = db.scalar(select(Job).where(Job.id == job_id, Job.owner_id == user.id))
    if not job:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "OFFRE_INTROUVABLE", "message": "Cette offre d'emploi n'existe pas."},
        )

    current_required = _parse_criteria(job.required_criteria)
    current_preferred = _parse_criteria(job.preferred_criteria)
    title = payload.title if payload.title is not None else job.title
    required = payload.required_criteria if payload.required_criteria is not None else current_required
    preferred = payload.preferred_criteria if payload.preferred_criteria is not None else current_preferred
    _validate_job_content(title, required, preferred)

    if payload.title is not None:
        job.title = payload.title.strip()
    if payload.organization is not None:
        job.organization = payload.organization.strip()
    if payload.description is not None:
        job.description = payload.description.strip()
    if payload.required_criteria is not None:
        job.required_criteria = json.dumps(payload.required_criteria, ensure_ascii=False)
    if payload.preferred_criteria is not None:
        job.preferred_criteria = json.dumps(payload.preferred_criteria, ensure_ascii=False)
    if payload.status is not None:
        job.status = payload.status
        if payload.status == "ouverte":
            job.published_at = job.published_at or datetime.now(timezone.utc)
    optional_fields = (
        "responsibilities", "department", "category", "location", "workplace_type",
        "employment_type", "experience_level", "salary_min", "salary_max",
        "salary_currency", "positions", "application_deadline",
    )
    for field_name in optional_fields:
        value = getattr(payload, field_name)
        if value is not None:
            setattr(job, field_name, value)
    if payload.application_questions is not None:
        job.application_questions = json.dumps(payload.application_questions, ensure_ascii=False)

    db.commit()
    db.refresh(job)
    return serialize_job(db, job)


@router.delete("/{job_id}", status_code=status.HTTP_204_NO_CONTENT, response_model=None)
def delete_job(
    job_id: str,
    db: Session = Depends(get_db),
    user: AuthenticatedUser = Depends(require_recruiter),
) -> None:
    job = db.scalar(select(Job).where(Job.id == job_id, Job.owner_id == user.id))
    if not job:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "OFFRE_INTROUVABLE", "message": "Cette offre d'emploi n'existe pas."},
        )

    stored_paths = [
        document.stored_path
        for candidate in job.candidates
        for document in candidate.documents
    ]
    try:
        get_vector_store().delete_job(job.id)
    except Exception:  # noqa: BLE001
        pass

    db.delete(job)
    db.commit()

    for stored_path in stored_paths:
        path = Path(stored_path)
        if path.exists():
            try:
                path.unlink()
            except OSError:
                pass


@router.post("/suggest-criteria", response_model=JobSuggestionResponse)
async def suggest_criteria(
    payload: JobSuggestionRequest,
    _user: AuthenticatedUser = Depends(require_recruiter),
) -> JobSuggestionResponse:
    llm = GeminiService()
    try:
        suggestion = await llm.suggest_criteria(
            payload.title, payload.organization, payload.description
        )
    except GeminiError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail={"code": "GEMINI_INDISPONIBLE", "message": exc.message},
        ) from exc

    required = suggestion.get("required_criteria", [])
    preferred = suggestion.get("preferred_criteria", [])
    forbidden = detect_prohibited_criteria([*required, *preferred])
    if forbidden:
        blocked_terms = {item.term for item in forbidden}
        required = [item for item in required if item not in blocked_terms]
        preferred = [item for item in preferred if item not in blocked_terms]

    return JobSuggestionResponse(
        required_criteria=required,
        preferred_criteria=preferred,
    )


@candidate_router.get("/jobs", response_model=list[JobRead])
def list_open_jobs_for_candidate(
    db: Session = Depends(get_db),
    _user: AuthenticatedUser = Depends(require_candidate),
) -> list[JobRead]:
    jobs = db.scalars(
        select(Job).where(Job.status == "ouverte").order_by(Job.created_at.desc())
    ).all()
    return [serialize_job(db, job) for job in jobs]
