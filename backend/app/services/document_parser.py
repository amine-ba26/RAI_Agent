"""Extraction de texte depuis les fichiers PDF et DOCX."""

from __future__ import annotations

from dataclasses import dataclass, field
from pathlib import Path

import fitz  # PyMuPDF
from docx import Document as DocxDocument

SCANNED_PDF_MESSAGE = (
    "Impossible d'extraire du texte de ce document. "
    "Les PDF scannés ne sont pas pris en charge dans cette version."
)


class DocumentParsingError(Exception):
    """Erreur métier de traitement documentaire."""


class ScannedDocumentError(DocumentParsingError):
    """Le document ne contient pas de texte exploitable."""


class UnsupportedDocumentError(DocumentParsingError):
    """Extension ou format non pris en charge."""


@dataclass
class ParsedPage:
    page_number: int | None
    text: str
    section_label: str | None = None


@dataclass
class ParsedDocument:
    pages: list[ParsedPage] = field(default_factory=list)
    number_of_pages: int = 0
    document_type: str = ""

    @property
    def full_text(self) -> str:
        return "\n\n".join(page.text for page in self.pages if page.text.strip())


SUPPORTED_EXTENSIONS = {".pdf", ".docx"}


def detect_document_type(filename: str) -> str:
    extension = Path(filename).suffix.lower()
    if extension == ".pdf":
        return "pdf"
    if extension == ".docx":
        return "docx"
    raise UnsupportedDocumentError(
        "Format non pris en charge. Seuls les fichiers PDF et DOCX sont acceptés."
    )


def parse_document(path: str | Path, filename: str | None = None) -> ParsedDocument:
    source = Path(path)
    name = filename or source.name
    document_type = detect_document_type(name)
    if document_type == "pdf":
        return _parse_pdf(source)
    return _parse_docx(source)


def _parse_pdf(path: Path) -> ParsedDocument:
    try:
        pdf = fitz.open(path)
    except Exception as exc:  # noqa: BLE001
        raise DocumentParsingError("Le fichier PDF est illisible ou corrompu.") from exc

    try:
        if pdf.needs_pass:
            raise DocumentParsingError("Les PDF protégés par mot de passe ne sont pas pris en charge.")

        pages: list[ParsedPage] = []
        for index, page in enumerate(pdf, start=1):
            text = page.get_text("text") or ""
            if text.strip():
                pages.append(ParsedPage(page_number=index, text=text))

        total_characters = sum(len(page.text) for page in pages)
        if total_characters < 20:
            raise ScannedDocumentError(SCANNED_PDF_MESSAGE)

        return ParsedDocument(
            pages=pages,
            number_of_pages=pdf.page_count,
            document_type="pdf",
        )
    finally:
        pdf.close()


def _parse_docx(path: Path) -> ParsedDocument:
    try:
        document = DocxDocument(str(path))
    except Exception as exc:  # noqa: BLE001
        raise DocumentParsingError("Le fichier DOCX est illisible ou corrompu.") from exc

    blocks: list[ParsedPage] = []
    paragraph_index = 0
    for paragraph in document.paragraphs:
        text = (paragraph.text or "").strip()
        if not text:
            continue
        paragraph_index += 1
        blocks.append(
            ParsedPage(
                page_number=None,
                text=text,
                section_label=f"Paragraphe {paragraph_index}",
            )
        )

    for table_index, table in enumerate(document.tables, start=1):
        rows: list[str] = []
        for row in table.rows:
            cells = [cell.text.strip() for cell in row.cells if cell.text.strip()]
            if cells:
                rows.append(" | ".join(cells))
        if rows:
            blocks.append(
                ParsedPage(
                    page_number=None,
                    text="\n".join(rows),
                    section_label=f"Tableau {table_index}",
                )
            )

    if not blocks or sum(len(block.text) for block in blocks) < 20:
        raise ScannedDocumentError(
            "Impossible d'extraire du texte de ce document. "
            "Le document ne contient pas de texte exploitable."
        )

    return ParsedDocument(
        pages=blocks,
        number_of_pages=max(1, len(blocks)),
        document_type="docx",
    )
