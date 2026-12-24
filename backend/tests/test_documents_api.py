import asyncio
import io
from pathlib import Path
from types import SimpleNamespace

import pytest
from starlette.datastructures import Headers, UploadFile

from app.models.document import Document
from app.services import document_service
from app.services.document_service import UploadValidationError, save_upload
from app.services.vector_store import get_vector_store
from tests.helpers import CV_A_PAGES, build_blank_pdf, build_pdf


class FakeEmbeddingService:
    async def embed_texts(self, texts):
        return [[float((index % 7) + 1) for _ in range(8)] for index, _ in enumerate(texts)]


def _upload(client, candidate_id, filename, content, content_type):
    return client.post(
        f"/api/candidates/{candidate_id}/documents",
        files={"file": (filename, content, content_type)},
    )


def test_document_upload_indexes_chunks_and_deletes_vectors(
    client, db, make_job, monkeypatch, tmp_path
):
    monkeypatch.setattr(document_service, "EmbeddingService", FakeEmbeddingService)
    job = make_job()
    candidate = client.post(f"/api/jobs/{job['id']}/candidates", json={}).json()
    pdf_path = build_pdf(tmp_path / "cv.pdf", CV_A_PAGES)
    content = pdf_path.read_bytes()

    response = _upload(client, candidate["id"], "cv.pdf", content, "application/pdf")
    assert response.status_code == 201, response.text
    document = response.json()
    assert document["processing_status"] == "traite"
    assert document["document_type"] == "pdf"
    assert document["number_of_pages"] == 2
    assert document["chunk_count"] > 0

    stored = db.get(Document, document["id"])
    assert stored is not None
    stored_path = Path(stored.stored_path)
    assert stored_path.exists()
    assert get_vector_store().document_chunk_count(document["id"]) > 0

    listed = client.get(f"/api/candidates/{candidate['id']}/documents")
    assert listed.status_code == 200
    assert len(listed.json()) == 1

    reprocessed = client.post(f"/api/documents/{document['id']}/reprocess")
    assert reprocessed.status_code == 200
    assert reprocessed.json()["processing_status"] == "traite"

    deleted = client.delete(f"/api/documents/{document['id']}")
    assert deleted.status_code == 204
    assert get_vector_store().document_chunk_count(document["id"]) == 0
    assert not stored_path.exists()
    db.expire_all()
    assert db.get(Document, document["id"]) is None
    assert client.get(f"/api/candidates/{candidate['id']}/documents").json() == []


def test_document_download_returns_file_for_authorized_recruiter(
    client, db, make_candidate, tmp_path
):
    candidate = make_candidate()
    content = b"%PDF-1.4\nprivate candidate document"
    stored_path = tmp_path / "cv.pdf"
    stored_path.write_bytes(content)
    document = Document(
        candidate_id=candidate["id"],
        filename="cv.pdf",
        stored_path=str(stored_path),
        document_type="pdf",
        number_of_pages=1,
        chunk_count=0,
        processing_status="traite",
    )
    db.add(document)
    db.commit()
    db.refresh(document)

    response = client.get(f"/api/documents/{document.id}/download")

    assert response.status_code == 200
    assert response.content == content
    assert response.headers["content-type"] == "application/pdf"
    assert 'filename="cv.pdf"' in response.headers["content-disposition"]


def test_unsupported_file_is_rejected(client, make_candidate):
    candidate = make_candidate()
    response = _upload(client, candidate["id"], "cv.txt", b"texte", "text/plain")
    assert response.status_code == 400
    assert response.json()["detail"]["code"] == "FICHIER_INVALIDE"
    assert "PDF et DOCX" in response.json()["detail"]["message"]


def test_content_must_match_announced_format(client, make_candidate):
    candidate = make_candidate()
    response = _upload(
        client,
        candidate["id"],
        "faux.pdf",
        b"ce n'est pas un pdf",
        "application/pdf",
    )
    assert response.status_code == 400
    assert response.json()["detail"]["code"] == "FICHIER_INVALIDE"


def test_mime_type_is_validated(client, make_candidate):
    candidate = make_candidate()
    response = _upload(
        client,
        candidate["id"],
        "cv.pdf",
        b"%PDF-1.4\ncontenu",
        "text/plain",
    )
    assert response.status_code == 400
    assert response.json()["detail"]["code"] == "FICHIER_INVALIDE"


def test_scanned_pdf_reports_processing_failure(client, make_job, monkeypatch, tmp_path):
    monkeypatch.setattr(document_service, "EmbeddingService", FakeEmbeddingService)
    job = make_job()
    candidate = client.post(f"/api/jobs/{job['id']}/candidates", json={}).json()
    content = build_blank_pdf(tmp_path / "scan.pdf").read_bytes()

    response = _upload(client, candidate["id"], "scan.pdf", content, "application/pdf")
    assert response.status_code == 201
    document = response.json()
    assert document["processing_status"] == "echec"
    assert "PDF scannés" in document["processing_message"]


def test_ollama_unavailable_is_reported_without_crashing(client, make_job, tmp_path):
    job = make_job()
    candidate = client.post(f"/api/jobs/{job['id']}/candidates", json={}).json()
    content = build_pdf(tmp_path / "cv.pdf", CV_A_PAGES).read_bytes()

    response = _upload(client, candidate["id"], "cv.pdf", content, "application/pdf")
    assert response.status_code == 201
    document = response.json()
    assert document["processing_status"] == "echec"
    assert "indisponible" in document["processing_message"].lower()


def test_upload_size_limit_is_enforced(monkeypatch, tmp_path):
    settings = SimpleNamespace(
        max_upload_size_bytes=120,
        max_upload_size_mb=1,
        resolved_upload_directory=str(tmp_path),
    )
    monkeypatch.setattr(document_service, "get_settings", lambda: settings)
    content = b"%PDF-1.4\n" + b"0" * 200
    upload = UploadFile(
        file=io.BytesIO(content),
        filename="cv.pdf",
        headers=Headers({"content-type": "application/pdf"}),
    )

    with pytest.raises(UploadValidationError) as exc_info:
        asyncio.run(save_upload(upload))
    assert "taille maximale" in str(exc_info.value)


def test_empty_upload_is_rejected(monkeypatch, tmp_path):
    settings = SimpleNamespace(
        max_upload_size_bytes=1024,
        max_upload_size_mb=1,
        resolved_upload_directory=str(tmp_path),
    )
    monkeypatch.setattr(document_service, "get_settings", lambda: settings)
    upload = UploadFile(
        file=io.BytesIO(b""),
        filename="cv.pdf",
        headers=Headers({"content-type": "application/pdf"}),
    )

    with pytest.raises(UploadValidationError) as exc_info:
        asyncio.run(save_upload(upload))
    assert "vide" in str(exc_info.value)
