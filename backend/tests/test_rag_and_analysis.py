import asyncio
import json

import pytest

from app.models.candidate import Candidate
from app.models.conversation import AssistantConversation
from app.models.job import Job
from tests.conftest import TEST_RECRUITER
from app.services import analysis_service, rag_service
from app.services.gemini_service import GeminiError
from app.services.rag_service import (
    NO_EVIDENCE_ANSWER,
    _extract_json,
    _validate_sources,
)


class FakeEmbeddingService:
    async def embed_query(self, _text):
        return [0.1, 0.2, 0.3, 0.4]


class EmptyVectorStore:
    def search(self, **_kwargs):
        return []


class SingleChunkVectorStore:
    def __init__(self, text):
        self.text = text
        self.calls = 0
        self.filters = []

    def search(self, **kwargs):
        self.calls += 1
        self.filters.append(kwargs)
        if self.calls == 1:
            return [
                {
                    "text": self.text,
                    "page_number": 2,
                    "source_filename": "CV.pdf",
                    "section_label": "",
                    "document_id": "doc-1",
                    "chunk_id": "chunk-1",
                    "metadata": {},
                }
            ]
        return []


class FixedVectorStore:
    def __init__(self, chunks):
        self.chunks = chunks

    def search(self, **_kwargs):
        return self.chunks


class FakeLLM:
    async def chat(self, _messages, **_kwargs):
        return json.dumps(
            {
                "answer": "Le meilleur candidat pour ce poste est retenu.",
                "sources": [
                    {
                        "document_name": "CV.pdf",
                        "page": 9,
                        "quotation": "Le candidat a développé une API en Python avec FastAPI.",
                        "explanation": "Cette phrase mentionne les compétences demandées.",
                    }
                ],
                "limitations": ["La durée de l'expérience n'est pas précisée."],
                "human_validation_required": True,
            }
        )


def _create_job_and_candidate(db, *, required=None):
    job = Job(
        owner_id=TEST_RECRUITER.id,
        title="Développeur Python",
        organization="Entreprise Fictive",
        description="",
        required_criteria=json.dumps(required if required is not None else ["Python", "Docker"]),
        preferred_criteria="[]",
        status="ouverte",
    )
    db.add(job)
    db.flush()
    candidate = Candidate(
        job_id=job.id,
        candidate_reference="CAND-001",
        display_name="Profil test",
    )
    db.add(candidate)
    db.commit()
    db.refresh(candidate)
    return job, candidate


def test_rag_returns_exact_no_evidence_answer(db, monkeypatch):
    _job, candidate = _create_job_and_candidate(db)
    monkeypatch.setattr(rag_service, "EmbeddingService", FakeEmbeddingService)
    monkeypatch.setattr(rag_service, "get_vector_store", lambda: EmptyVectorStore())

    result = asyncio.run(
        rag_service.answer_question(db, candidate, "Quelles compétences Python sont mentionnées ?")
    )

    assert result.answer == NO_EVIDENCE_ANSWER
    assert result.sources == []
    assert result.human_validation_required is True
    assert result.human_validation_message
    assert any("ne signifie pas" in limitation for limitation in result.limitations)
    assert db.query(AssistantConversation).count() == 1


def test_rag_neutralizes_decision_language_and_verifies_citations(db, monkeypatch):
    _job, candidate = _create_job_and_candidate(db)
    chunk_text = "Le candidat a développé une API en Python avec FastAPI."
    store = FixedVectorStore(
        [
            {
                "text": chunk_text,
                "page_number": 2,
                "source_filename": "CV.pdf",
                "section_label": "",
                "document_id": "doc-1",
                "chunk_id": "chunk-1",
                "metadata": {},
            }
        ]
    )
    monkeypatch.setattr(rag_service, "EmbeddingService", FakeEmbeddingService)
    monkeypatch.setattr(rag_service, "get_vector_store", lambda: store)
    monkeypatch.setattr(rag_service, "GeminiService", FakeLLM)

    result = asyncio.run(rag_service.answer_question(db, candidate, "Quelles compétences ?"))

    assert "meilleur candidat" not in result.answer
    assert "neutralisée" in result.answer
    assert any("décision" in limitation.lower() for limitation in result.limitations)
    assert len(result.sources) == 1
    assert result.sources[0].verified is True
    assert result.sources[0].page == 2
    assert result.sources[0].document_name == "CV.pdf"
    assert result.sources[0].quotation == chunk_text



class CapturingLLM:
    def __init__(self):
        self.messages = []

    async def chat(self, messages, **_kwargs):
        self.messages = messages
        return json.dumps(
            {
                "answer": NO_EVIDENCE_ANSWER,
                "sources": [],
                "limitations": [],
                "human_validation_required": True,
            }
        )


def test_extract_json_accepts_fenced_and_wrapped_output():
    parsed = _extract_json('Voici la réponse :\n```json\n{"answer": "ok", "sources": []}\n```')
    assert parsed is not None
    assert parsed["answer"] == "ok"


def test_follow_up_question_uses_conversation_history(db, monkeypatch):
    _job, candidate = _create_job_and_candidate(db)
    db.add(
        AssistantConversation(
            job_id=candidate.job_id,
            candidate_id=candidate.id,
            question="Quelles compétences Python sont mentionnées ?",
            answer="Python et FastAPI sont mentionnés.",
        )
    )
    db.commit()
    store = FixedVectorStore(
        [
            {
                "text": "Expérience avec Django et Python.",
                "page_number": 1,
                "source_filename": "CV.pdf",
                "section_label": "",
                "document_id": "doc-1",
                "chunk_id": "chunk-1",
                "metadata": {},
            }
        ]
    )
    llm = CapturingLLM()
    monkeypatch.setattr(rag_service, "EmbeddingService", FakeEmbeddingService)
    monkeypatch.setattr(rag_service, "get_vector_store", lambda: store)
    monkeypatch.setattr(rag_service, "GeminiService", lambda: llm)

    result = asyncio.run(rag_service.answer_question(db, candidate, "Et Django ?"))

    assert result.answer == NO_EVIDENCE_ANSWER
    prompt = llm.messages[-1]["content"]
    assert "Quelles compétences Python sont mentionnées" in prompt
    assert "Et Django ?" in prompt
    assert "HISTORIQUE RÉCENT" in prompt
    assert "CONTEXTE DE L'OFFRE" in prompt
    assert "Critères obligatoires de l'offre : Python; Docker" in prompt


def test_ambiguous_short_question_requests_clarification(db, monkeypatch):
    _job, candidate = _create_job_and_candidate(db)

    class UnexpectedEmbedding:
        async def embed_query(self, _text):
            raise AssertionError("L'embedding ne doit pas être appelé pour une question ambiguë.")

    monkeypatch.setattr(rag_service, "EmbeddingService", UnexpectedEmbedding)

    result = asyncio.run(rag_service.answer_question(db, candidate, "Python ?"))

    assert "imprécise" in result.answer
    assert result.sources == []
    assert result.human_validation_required is True


def test_rag_preserves_gemini_error_for_api_handler(db, monkeypatch):
    _job, candidate = _create_job_and_candidate(db)

    class FailingLLM:
        async def chat(self, _messages, **_kwargs):
            raise GeminiError("La clé GEMINI_API_KEY est invalide.")

    monkeypatch.setattr(rag_service, "EmbeddingService", FakeEmbeddingService)
    monkeypatch.setattr(
        rag_service,
        "get_vector_store",
        lambda: FixedVectorStore([{"text": "Expérience avec Python et FastAPI."}]),
    )
    monkeypatch.setattr(rag_service, "GeminiService", FailingLLM)

    with pytest.raises(GeminiError, match="GEMINI_API_KEY"):
        asyncio.run(
            rag_service.answer_question(
                db,
                candidate,
                "Quelles compétences Python sont mentionnées ?",
            )
        )

def test_citation_validation_neutralizes_hallucinated_quote():
    chunks = [
        {
            "text": "Développement d'une API en Python. Expérience avec FastAPI.",
            "page_number": 2,
            "source_filename": "CV.pdf",
            "section_label": "",
        }
    ]
    limitations = []
    citations = _validate_sources(
        [
            {
                "document_name": "CV.pdf",
                "page": 9,
                "quotation": "Développement d'une API en Python.",
                "explanation": "Preuve directe.",
            },
            {
                "document_name": "CV.pdf",
                "page": 4,
                "quotation": "Le candidat possède 20 ans d'expérience chez Google.",
                "explanation": "Passage inventé.",
            },
        ],
        chunks,
        limitations,
    )

    assert citations[0].verified is True
    assert citations[0].page == 2
    assert citations[0].quotation == "Développement d'une API en Python."
    assert citations[1].verified is False
    assert citations[1].quotation is None
    assert "Citation non vérifiée" == citations[1].document_name
    assert limitations


def test_evidence_analysis_marks_found_and_missing_criteria(db, monkeypatch):
    _job, candidate = _create_job_and_candidate(db)
    store = SingleChunkVectorStore("Développement d'une API en Python avec FastAPI.")
    monkeypatch.setattr(analysis_service, "EmbeddingService", FakeEmbeddingService)
    monkeypatch.setattr(analysis_service, "get_vector_store", lambda: store)

    result = asyncio.run(analysis_service.analyze_candidate(db, candidate))
    by_criterion = {item.criterion: item for item in result.criteria_analysis}

    assert by_criterion["Python"].status.value == "EVIDENCE_FOUND"
    assert by_criterion["Python"].source == "CV.pdf"
    assert by_criterion["Python"].page == 2
    assert by_criterion["Docker"].status.value == "NOT_MENTIONED"
    assert by_criterion["Docker"].evidence is None
    assert "Docker" in result.missing_information
    assert result.human_validation_required is True
    assert result.human_validation_message
    assert all("ne signifie pas" in item.explanation for item in result.criteria_analysis if item.status.value == "NOT_MENTIONED")
    assert store.filters
    assert all(call["job_id"] == candidate.job_id for call in store.filters)
    assert all(call["candidate_id"] == candidate.id for call in store.filters)

    payload = result.model_dump()
    forbidden = {"score", "rank", "ranking", "recommendation", "suitability"}
    assert forbidden.isdisjoint(payload.keys())
    for item in payload["criteria_analysis"]:
        assert forbidden.isdisjoint(item.keys())


def test_identity_details_do_not_change_professional_evidence(db, monkeypatch):
    job, candidate_a = _create_job_and_candidate(db)
    candidate_b = Candidate(
        job_id=job.id,
        candidate_reference="CAND-002",
        display_name="Autre identité fictive",
    )
    db.add(candidate_b)
    db.commit()
    db.refresh(candidate_b)

    monkeypatch.setattr(analysis_service, "EmbeddingService", FakeEmbeddingService)
    monkeypatch.setattr(
        analysis_service,
        "get_vector_store",
        lambda: FixedVectorStore(
            [
                {
                    "text": "Développement d'une API en Python avec FastAPI.",
                    "page_number": 2,
                    "source_filename": "CV.pdf",
                    "section_label": "",
                }
            ]
        ),
    )

    result_a = asyncio.run(analysis_service.analyze_candidate(db, candidate_a))
    result_b = asyncio.run(analysis_service.analyze_candidate(db, candidate_b))

    statuses_a = {item.criterion: item.status for item in result_a.criteria_analysis}
    statuses_b = {item.criterion: item.status for item in result_b.criteria_analysis}
    assert statuses_a == statuses_b
    assert result_a.criteria_analysis[0].evidence == result_b.criteria_analysis[0].evidence


def test_analysis_without_criteria_is_explicit(db, monkeypatch):
    _job, candidate = _create_job_and_candidate(db, required=[])
    monkeypatch.setattr(analysis_service, "EmbeddingService", FakeEmbeddingService)
    monkeypatch.setattr(analysis_service, "get_vector_store", lambda: EmptyVectorStore())

    result = asyncio.run(analysis_service.analyze_candidate(db, candidate))
    assert result.criteria_analysis == []
    assert any("Aucun critère" in limitation for limitation in result.limitations)


def test_unrelated_neighbour_chunks_do_not_hide_missing_criteria(db, monkeypatch):
    """ChromaDB renvoie toujours ses plus proches voisins, même hors sujet.

    Un document indexé ne doit donc pas transformer chaque critère absent en UNCERTAIN :
    sans correspondance textuelle, le statut reste NOT_MENTIONED.
    """
    _job, candidate = _create_job_and_candidate(db)
    unrelated_chunks = [
        {
            "text": "Organisation d'événements internes et accueil des visiteurs.",
            "page_number": 1,
            "source_filename": "CV.pdf",
            "section_label": "",
        }
    ]
    monkeypatch.setattr(analysis_service, "EmbeddingService", FakeEmbeddingService)
    monkeypatch.setattr(
        analysis_service, "get_vector_store", lambda: FixedVectorStore(unrelated_chunks)
    )

    result = asyncio.run(analysis_service.analyze_candidate(db, candidate))
    by_criterion = {item.criterion: item for item in result.criteria_analysis}

    assert by_criterion["Python"].status.value == "NOT_MENTIONED"
    assert by_criterion["Docker"].status.value == "NOT_MENTIONED"
    assert set(result.missing_information) == {"Python", "Docker"}
    assert result.uncertain_information == []


def test_partial_mention_is_flagged_as_uncertain(db, monkeypatch):
    _job, candidate = _create_job_and_candidate(db, required=["Docker Compose"])
    chunks = [
        {
            "text": "Utilisation de Docker pour déployer les applications.",
            "page_number": 3,
            "source_filename": "CV.pdf",
            "section_label": "",
        }
    ]
    monkeypatch.setattr(analysis_service, "EmbeddingService", FakeEmbeddingService)
    monkeypatch.setattr(analysis_service, "get_vector_store", lambda: FixedVectorStore(chunks))

    result = asyncio.run(analysis_service.analyze_candidate(db, candidate))
    entry = result.criteria_analysis[0]

    assert entry.status.value == "UNCERTAIN"
    assert entry.evidence and "Docker" in entry.evidence
    assert entry.page == 3
    assert result.uncertain_information == ["Docker Compose"]
    assert result.missing_information == []
