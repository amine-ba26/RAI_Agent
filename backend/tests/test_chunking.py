from app.services.chunker import chunk_document, page_reference
from app.services.document_parser import ParsedDocument, ParsedPage


def test_chunks_respect_size_and_preserve_metadata():
    text = "Python et FastAPI. " * 200
    parsed = ParsedDocument(
        pages=[ParsedPage(page_number=2, text=text)],
        number_of_pages=3,
        document_type="pdf",
    )
    chunks = chunk_document(parsed, chunk_size=200, overlap=40)

    assert len(chunks) > 1
    assert all(len(chunk.text) <= 200 for chunk in chunks)
    assert all(chunk.page_number == 2 for chunk in chunks)
    assert all(chunk.text.strip() for chunk in chunks)
    assert [chunk.chunk_index for chunk in chunks] == list(range(1, len(chunks) + 1))


def test_chunking_keeps_docx_section_reference():
    parsed = ParsedDocument(
        pages=[
            ParsedPage(page_number=None, text="Python et SQL.", section_label="Paragraphe 3"),
            ParsedPage(page_number=None, text="React et JavaScript.", section_label="Paragraphe 4"),
        ],
        number_of_pages=2,
        document_type="docx",
    )
    chunks = chunk_document(parsed, chunk_size=100, overlap=10)

    assert len(chunks) == 2
    assert chunks[0].section_label == "Paragraphe 3"
    assert chunks[1].section_label == "Paragraphe 4"
    assert page_reference(parsed.pages[0]) == "Paragraphe 3"
    assert page_reference(ParsedPage(page_number=1, text="x")) == "page 1"
