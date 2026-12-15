from app.services.vector_store import get_vector_store

VECTOR = [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8]


def _add(store, *, chunk_id, job_id, candidate_id, document_id, page, text):
    store.add_chunks(
        ids=[chunk_id],
        embeddings=[VECTOR],
        documents=[text],
        metadatas=[
            {
                "job_id": job_id,
                "candidate_id": candidate_id,
                "document_id": document_id,
                "page_number": page,
                "chunk_id": chunk_id,
                "source_filename": f"{document_id}.pdf",
                "section_label": "",
                "document_type": "pdf",
            }
        ],
    )


def test_search_is_strictly_filtered_by_job_and_candidate():
    store = get_vector_store()
    _add(
        store,
        chunk_id="a1",
        job_id="job-a",
        candidate_id="cand-a",
        document_id="doc-a",
        page=1,
        text="Python et FastAPI.",
    )
    _add(
        store,
        chunk_id="a2",
        job_id="job-a",
        candidate_id="cand-a",
        document_id="doc-a",
        page=2,
        text="React et JavaScript.",
    )
    _add(
        store,
        chunk_id="b1",
        job_id="job-a",
        candidate_id="cand-b",
        document_id="doc-b",
        page=1,
        text="SQL et Docker.",
    )
    _add(
        store,
        chunk_id="c1",
        job_id="job-b",
        candidate_id="cand-c",
        document_id="doc-c",
        page=1,
        text="Python et SQL.",
    )

    matches_a = store.search(
        query_embedding=VECTOR,
        job_id="job-a",
        candidate_id="cand-a",
        top_k=10,
    )
    assert {item["chunk_id"] for item in matches_a} == {"a1", "a2"}
    assert all(item["document_id"] == "doc-a" for item in matches_a)
    assert all(item["source_filename"] == "doc-a.pdf" for item in matches_a)

    matches_b = store.search(
        query_embedding=VECTOR,
        job_id="job-a",
        candidate_id="cand-b",
        top_k=10,
    )
    assert {item["chunk_id"] for item in matches_b} == {"b1"}

    matches_other_job = store.search(
        query_embedding=VECTOR,
        job_id="job-b",
        candidate_id="cand-c",
        top_k=10,
    )
    assert {item["chunk_id"] for item in matches_other_job} == {"c1"}

    assert store.count() == 4


def test_delete_document_removes_only_its_vectors():
    store = get_vector_store()
    _add(
        store,
        chunk_id="a1",
        job_id="job-a",
        candidate_id="cand-a",
        document_id="doc-a",
        page=1,
        text="Python.",
    )
    _add(
        store,
        chunk_id="a2",
        job_id="job-a",
        candidate_id="cand-a",
        document_id="doc-b",
        page=1,
        text="FastAPI.",
    )

    store.delete_document("doc-a")
    assert store.document_chunk_count("doc-a") == 0
    assert store.document_chunk_count("doc-b") == 1
    assert store.count() == 1


def test_delete_candidate_and_job_remove_vectors():
    store = get_vector_store()
    _add(
        store,
        chunk_id="a1",
        job_id="job-a",
        candidate_id="cand-a",
        document_id="doc-a",
        page=1,
        text="Python.",
    )
    _add(
        store,
        chunk_id="b1",
        job_id="job-a",
        candidate_id="cand-b",
        document_id="doc-b",
        page=1,
        text="SQL.",
    )

    store.delete_candidate("cand-a")
    assert store.count() == 1

    store.delete_job("job-a")
    assert store.count() == 0
