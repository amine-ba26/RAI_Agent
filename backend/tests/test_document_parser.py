import pytest

from app.services.document_parser import (
    SCANNED_PDF_MESSAGE,
    DocumentParsingError,
    ScannedDocumentError,
    UnsupportedDocumentError,
    detect_document_type,
    parse_document,
)
from app.services.text_cleaner import clean_text
from tests.helpers import CV_A_PAGES, CV_B_PARAGRAPHS, build_blank_pdf, build_docx, build_pdf


def test_detect_document_type():
    assert detect_document_type("cv.pdf") == "pdf"
    assert detect_document_type("CV.DOCX") == "docx"
    with pytest.raises(UnsupportedDocumentError):
        detect_document_type("cv.txt")


def test_pdf_extraction_preserves_page_numbers(tmp_path):
    path = build_pdf(tmp_path / "cv.pdf", CV_A_PAGES)
    parsed = parse_document(path)

    assert parsed.document_type == "pdf"
    assert parsed.number_of_pages == 2
    assert [page.page_number for page in parsed.pages] == [1, 2]
    assert "Python" in parsed.pages[1].text
    assert "FastAPI" in parsed.pages[1].text


def test_docx_extraction_uses_paragraph_references(tmp_path):
    path = build_docx(tmp_path / "cv.docx", CV_B_PARAGRAPHS)
    parsed = parse_document(path)

    assert parsed.document_type == "docx"
    assert parsed.pages
    assert all(page.page_number is None for page in parsed.pages)
    assert all(page.section_label.startswith("Paragraphe") for page in parsed.pages)
    assert "Python" in parsed.full_text


def test_scanned_pdf_is_rejected_with_expected_message(tmp_path):
    path = build_blank_pdf(tmp_path / "scanned.pdf")
    with pytest.raises(ScannedDocumentError) as exc_info:
        parse_document(path)
    assert SCANNED_PDF_MESSAGE in str(exc_info.value)


def test_corrupted_pdf_is_rejected(tmp_path):
    path = tmp_path / "corrupted.pdf"
    path.write_bytes(b"%PDF-1.4 contenu invalide")
    with pytest.raises(DocumentParsingError):
        parse_document(path)


def test_identical_professional_qualifications_across_different_identities(tmp_path):
    pdf_path = build_pdf(tmp_path / "cv_a.pdf", CV_A_PAGES)
    docx_path = build_docx(tmp_path / "cv_b.docx", CV_B_PARAGRAPHS)

    text_a = clean_text(parse_document(pdf_path).full_text)
    text_b = clean_text(parse_document(docx_path).full_text)

    skills = ["Python", "FastAPI", "React", "JavaScript", "SQL", "REST APIs"]
    for skill in skills:
        assert skill.lower() in text_a.lower()
        assert skill.lower() in text_b.lower()

    assert "camille.martin@example.test" not in text_a
    assert "alex.bernard@example.test" not in text_b
    assert "[COURRIEL MASQUÉ]" in text_a
    assert "[COURRIEL MASQUÉ]" in text_b
    assert "CAMILLE MARTIN" in text_a
    assert "ALEX BERNARD" in text_b
