"""Découpage du texte en fragments (chunks) avec chevauchement."""

from __future__ import annotations

from dataclasses import dataclass

from app.services.document_parser import ParsedDocument, ParsedPage


@dataclass
class TextChunk:
    text: str
    page_number: int | None
    section_label: str | None
    chunk_index: int


def _split_text(text: str, chunk_size: int, overlap: int) -> list[str]:
    text = text.strip()
    if not text:
        return []
    if len(text) <= chunk_size:
        return [text]

    if overlap >= chunk_size:
        overlap = max(0, chunk_size // 4)

    chunks: list[str] = []
    start = 0
    length = len(text)
    while start < length:
        end = min(start + chunk_size, length)
        if end < length:
            window = text[start:end]
            break_at = max(
                window.rfind("\n\n"),
                window.rfind(". "),
                window.rfind("; "),
                window.rfind(" "),
            )
            if break_at > int(chunk_size * 0.5):
                end = start + break_at + 1
        piece = text[start:end].strip()
        if piece:
            chunks.append(piece)
        if end >= length:
            break
        start = max(end - overlap, start + 1)
    return chunks


def chunk_document(
    parsed: ParsedDocument,
    chunk_size: int = 900,
    overlap: int = 120,
) -> list[TextChunk]:
    chunks: list[TextChunk] = []
    index = 0
    for page in parsed.pages:
        for piece in _split_text(page.text, chunk_size, overlap):
            index += 1
            chunks.append(
                TextChunk(
                    text=piece,
                    page_number=page.page_number,
                    section_label=page.section_label,
                    chunk_index=index,
                )
            )
    return chunks


def page_reference(page: ParsedPage) -> str:
    if page.page_number is not None:
        return f"page {page.page_number}"
    if page.section_label:
        return page.section_label
    return "référence non disponible"
