"""Pipeline de traitement des documents importés (validation, extraction, indexation)."""

from __future__ import annotations

import re
import uuid
from pathlib import Path

from fastapi import UploadFile
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.models.candidate import Candidate
from app.models.document import Document
from app.services.chunker import chunk_document
from app.services.document_parser import (
    SUPPORTED_EXTENSIONS,
    DocumentParsingError,
    ParsedPage,
    parse_document,
)
from app.services.embedding_service import EmbeddingService
from app.services.llm_service import OllamaError
from app.services.text_cleaner import clean_text
from app.services.vector_store import VectorStoreError, get_vector_store

ALLOWED_MIME_TYPES = {
    "application/pdf",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/octet-stream",
    "application/zip",
}


class UploadValidationError(Exception):
    """Erreur de validation d'un fichier importé."""


def _sniff_matches(extension: str, content: bytes) -> bool:
    if extension == ".pdf":
        return content.startswith(b"%PDF")
    if extension == ".docx":
        return content.startswith(b"PK")
    return False


async def save_upload(upload: UploadFile) -> tuple[Path, str]:
    settings = get_settings()
    filename = Path(upload.filename or "").name
    if not filename:
        raise UploadValidationError("Le fichier ne possède pas de nom valide.")

    extension = Path(filename).suffix.lower()
    if extension not in SUPPORTED_EXTENSIONS:
        raise UploadValidationError(
            "Format non pris en charge. Seuls les fichiers PDF et DOCX sont acceptés."
        )

    if upload.content_type and upload.content_type not in ALLOWED_MIME_TYPES:
        raise UploadValidationError(
            "Type de contenu non autorisé. Importez uniquement un fichier PDF ou DOCX."
        )

    content = await upload.read(settings.max_upload_size_bytes + 1)
    if not content:
        raise UploadValidationError("Le fichier importé est vide.")
    if len(content) > settings.max_upload_size_bytes:
        raise UploadValidationError(
            f"Le fichier dépasse la taille maximale autorisée de {settings.max_upload_size_mb} Mo."
        )
    if not _sniff_matches(extension, content):
        raise UploadValidationError(
            "Le contenu du fichier ne correspond pas au format annoncé."
        )

    stored_name = f"{uuid.uuid4().hex}{extension}"
    target = Path(settings.resolved_upload_directory) / stored_name
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_bytes(content)
    return target, filename


def _clean_parsed_pages(parsed) -> None:  # noqa: ANN001
    cleaned_pages: list[ParsedPage] = []
    for page in parsed.pages:
        text = clean_text(page.text, redact=True)
        if text:
            cleaned_pages.append(
                ParsedPage(
                    page_number=page.page_number,
                    text=text,
                    section_label=page.section_label,
                )
            )
    parsed.pages = cleaned_pages


async def process_document(db: Session, document: Document) -> Document:
    """Extrait, nettoie, découpe, vectorise et met à jour le statut du document."""
    settings = get_settings()
    vector_store = get_vector_store()
    embedding_service = EmbeddingService()

    document.processing_status = "en_traitement"
    document.processing_message = None
    db.commit()

    try:
        parsed = parse_document(Path(document.stored_path), document.filename)
        document.number_of_pages = parsed.number_of_pages
        _clean_parsed_pages(parsed)
        chunks = chunk_document(parsed, settings.chunk_size, settings.chunk_overlap)
        if not chunks:
            raise DocumentParsingError(
                "Aucun contenu exploitable n'a été trouvé dans ce document."
            )

        embeddings = await embedding_service.embed_texts([chunk.text for chunk in chunks])

        ids = [f"{document.id}:{chunk.chunk_index}" for chunk in chunks]
        documents = [chunk.text for chunk in chunks]
        metadatas = []
        for chunk in chunks:
            metadatas.append(
                {
                    "job_id": document.candidate.job_id,
                    "candidate_id": document.candidate_id,
                    "document_id": document.id,
                    "page_number": chunk.page_number if chunk.page_number is not None else -1,
                    "chunk_id": ids[chunk.chunk_index - 1],
                    "source_filename": document.filename,
                    "section_label": chunk.section_label or "",
                    "document_type": document.document_type,
                }
            )

        vector_store.delete_document(document.id)
        vector_store.add_chunks(
            ids=ids,
            embeddings=embeddings,
            documents=documents,
            metadatas=metadatas,
        )

        document.chunk_count = len(chunks)
        document.processing_status = "traite"
        document.processing_message = None
    except DocumentParsingError as exc:
        document.processing_status = "echec"
        document.processing_message = str(exc)
    except OllamaError:
        document.processing_status = "echec"
        document.processing_message = (
            "Le document n'a pas pu être traité car l'assistant est temporairement indisponible. "
            "Le fichier a été conservé ; relancez le traitement plus tard."
        )
    except VectorStoreError:
        document.processing_status = "echec"
        document.processing_message = (
            "Le document n'a pas pu être enregistré. Le fichier a été conservé ; "
            "relancez le traitement."
        )
    except Exception:  # noqa: BLE001
        document.processing_status = "echec"
        document.processing_message = (
            "Le document n'a pas pu être traité. Le fichier a été conservé ; "
            "relancez le traitement."
        )

    db.commit()
    db.refresh(document)
    return document


async def reprocess_document(db: Session, document: Document) -> Document:
    path = Path(document.stored_path)
    if not path.exists():
        document.processing_status = "echec"
        document.processing_message = "Le fichier source est introuvable sur le disque local."
        db.commit()
        db.refresh(document)
        return document
    return await process_document(db, document)


def delete_document_files(document: Document) -> None:
    path = Path(document.stored_path)
    try:
        if path.exists():
            path.unlink()
    except OSError:
        pass


def build_candidate_reference(db: Session, job_id: str) -> str:
    """Génère la prochaine référence interne sans réutiliser un identifiant existant.

    Le comptage seul provoquerait une collision après la suppression d'une candidature
    intermédiaire (par exemple CAND-001 supprimée alors que CAND-002 existe).
    """
    references = db.scalars(
        select(Candidate.candidate_reference).where(Candidate.job_id == job_id)
    ).all()
    highest = 0
    for reference in references:
        matched = re.match(r"^CAND-(\d+)$", reference or "")
        if matched:
            highest = max(highest, int(matched.group(1)))
    return f"CAND-{highest + 1:03d}"
