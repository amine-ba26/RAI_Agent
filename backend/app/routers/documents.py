"""Points d'entrée REST d'import, de traitement et de suppression des documents."""

from __future__ import annotations

import mimetypes
from pathlib import Path

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from fastapi.responses import FileResponse
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.auth import AuthenticatedUser, get_current_user, require_recruiter
from app.core.database import get_db
from app.models.candidate import Candidate
from app.models.document import Document
from app.models.job import Job
from app.schemas.document import DocumentRead
from app.services.document_parser import detect_document_type
from app.services.document_service import (
    UploadValidationError,
    delete_document_files,
    process_document,
    reprocess_document,
    save_upload,
)
from app.services.vector_store import get_vector_store

router = APIRouter(prefix="/api", tags=["Documents"])


def _get_candidate_or_404(
    db: Session,
    candidate_id: str,
    user: AuthenticatedUser,
) -> Candidate:
    statement = select(Candidate).join(Job, Candidate.job_id == Job.id).where(
        Candidate.id == candidate_id
    )
    if user.role == "recruiter":
        statement = statement.where(Job.owner_id == user.id)
    else:
        statement = statement.where(Candidate.user_id == user.id)
    candidate = db.scalar(statement)
    if not candidate:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "CANDIDATURE_INTROUVABLE", "message": "Cette candidature n'existe pas."},
        )
    return candidate


def _get_document_or_404(
    db: Session,
    document_id: str,
    user: AuthenticatedUser,
) -> Document:
    statement = (
        select(Document)
        .join(Candidate, Document.candidate_id == Candidate.id)
        .join(Job, Candidate.job_id == Job.id)
        .where(Document.id == document_id)
    )
    if user.role == "recruiter":
        statement = statement.where(Job.owner_id == user.id)
    else:
        statement = statement.where(Candidate.user_id == user.id)
    document = db.scalar(statement)
    if not document:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "DOCUMENT_INTROUVABLE", "message": "Ce document n'existe pas."},
        )
    return document


@router.post(
    "/candidates/{candidate_id}/documents",
    response_model=DocumentRead,
    status_code=status.HTTP_201_CREATED,
)
async def upload_document(
    candidate_id: str,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    user: AuthenticatedUser = Depends(get_current_user),
) -> DocumentRead:
    candidate = _get_candidate_or_404(db, candidate_id, user)

    try:
        stored_path, original_name = await save_upload(file)
        document_type = detect_document_type(original_name)
    except UploadValidationError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"code": "FICHIER_INVALIDE", "message": str(exc)},
        ) from exc

    document = Document(
        candidate_id=candidate.id,
        filename=original_name,
        stored_path=str(stored_path),
        document_type=document_type,
        number_of_pages=0,
        chunk_count=0,
        processing_status="en_attente",
    )
    db.add(document)
    db.commit()
    db.refresh(document)

    document = await process_document(db, document)
    return DocumentRead.model_validate(document)


@router.get("/candidates/{candidate_id}/documents", response_model=list[DocumentRead])
def list_documents(
    candidate_id: str,
    db: Session = Depends(get_db),
    user: AuthenticatedUser = Depends(get_current_user),
) -> list[DocumentRead]:
    candidate = _get_candidate_or_404(db, candidate_id, user)
    documents = db.scalars(
        select(Document)
        .where(Document.candidate_id == candidate.id)
        .order_by(Document.created_at.desc())
    ).all()
    return [DocumentRead.model_validate(document) for document in documents]


@router.get("/documents/{document_id}/download")
def download_document(
    document_id: str,
    db: Session = Depends(get_db),
    user: AuthenticatedUser = Depends(get_current_user),
) -> FileResponse:
    document = _get_document_or_404(db, document_id, user)
    file_path = Path(document.stored_path)
    if not file_path.is_file():
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "FICHIER_INTROUVABLE", "message": "Le fichier de ce document est introuvable."},
        )
    return FileResponse(
        path=file_path,
        media_type=mimetypes.guess_type(document.filename)[0] or "application/octet-stream",
        filename=document.filename,
    )


@router.post("/documents/{document_id}/reprocess", response_model=DocumentRead)
async def reprocess(
    document_id: str,
    db: Session = Depends(get_db),
    user: AuthenticatedUser = Depends(require_recruiter),
) -> DocumentRead:
    document = _get_document_or_404(db, document_id, user)
    document = await reprocess_document(db, document)
    return DocumentRead.model_validate(document)


@router.delete(
    "/documents/{document_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    response_model=None,
)
def delete_document(
    document_id: str,
    db: Session = Depends(get_db),
    user: AuthenticatedUser = Depends(require_recruiter),
) -> None:
    document = _get_document_or_404(db, document_id, user)
    get_vector_store().delete_document(document.id)

    delete_document_files(document)
    db.delete(document)
    db.commit()
