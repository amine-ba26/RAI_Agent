"""Pipeline RAG personnalisé : validation, recherche, génération et vérification des citations."""

from __future__ import annotations

import json
import re
from datetime import datetime
from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.models.candidate import Candidate
from app.models.conversation import AssistantConversation
from app.prompts.rag_prompt import build_user_prompt
from app.prompts.system_prompt import SYSTEM_PROMPT
from app.schemas.assistant import ChatResponse, SourceCitation
from app.services.embedding_service import EmbeddingService
from app.services.gemini_service import GeminiService
from app.services.llm_service import OllamaError
from app.services.responsible_ai import (
    HUMAN_VALIDATION_MESSAGE,
    contains_decision_language,
)
from app.services.text_cleaner import normalize_for_comparison
from app.services.vector_store import get_vector_store

NO_EVIDENCE_ANSWER = "Information non trouvée dans les documents disponibles."


def _parse_job_criteria(raw: str) -> list[str]:
    try:
        parsed = json.loads(raw or "[]")
    except json.JSONDecodeError:
        return []
    return [str(item) for item in parsed] if isinstance(parsed, list) else []


class RagError(Exception):
    def __init__(self, message: str, status_code: int = 500) -> None:
        super().__init__(message)
        self.message = message
        self.status_code = status_code


def _extract_json(content: str) -> dict[str, Any] | None:
    """Extrait le premier objet JSON valide, même si le modèle ajoute du texte ou des balises."""
    cleaned = content.strip()
    cleaned = re.sub(r"^```(?:json)?\s*", "", cleaned, flags=re.IGNORECASE)
    cleaned = re.sub(r"\s*```$", "", cleaned)
    try:
        parsed = json.loads(cleaned)
        if isinstance(parsed, dict):
            return parsed
    except json.JSONDecodeError:
        pass

    decoder = json.JSONDecoder()
    for match in re.finditer(r"\{", cleaned):
        try:
            parsed, _ = decoder.raw_decode(cleaned[match.start() :])
        except json.JSONDecodeError:
            continue
        if isinstance(parsed, dict):
            return parsed
    return None


def _recent_history(
    db: Session,
    candidate: Candidate,
    limit: int = 5,
    since: datetime | None = None,
) -> list[dict[str, str]]:
    """Retourne les derniers échanges du même candidat et de la même offre."""
    statement = select(AssistantConversation).where(
        AssistantConversation.candidate_id == candidate.id,
        AssistantConversation.job_id == candidate.job_id,
    )
    if since is not None:
        statement = statement.where(AssistantConversation.created_at >= since)
    conversations = db.scalars(
        statement.order_by(AssistantConversation.created_at.desc()).limit(limit)
    ).all()
    return [
        {"question": item.question, "answer": item.answer}
        for item in reversed(conversations)
    ]


def _detect_intent(question: str) -> str:
    text = question.lower()
    if any(
        word in text
        for word in (
            "manquant",
            "manquante",
            "absent",
            "absente",
            "non mentionné",
            "non mentionnee",
            "pas mentionné",
            "pas mentionnee",
            "incomplet",
            "incomplète",
            "incomplete",
        )
    ):
        return "manquant"
    if any(word in text for word in ("certification", "certificat", "diplôme", "diplome")):
        return "certifications"
    if any(word in text for word in ("formation", "école", "ecole", "université", "universite")):
        return "formation"
    if any(word in text for word in ("compare", "comparer", "correspond", "adéquation", "adequation", "critère", "critere")):
        return "comparaison"
    if any(word in text for word in ("résume", "resume", "synthèse", "synthese", "récapitule", "recapitule")):
        return "synthese"
    if any(word in text for word in ("expérience", "experience", "projet", "réalisation", "realisation", "parcours")):
        return "experience"
    if any(
        word in text
        for word in (
            "compétence",
            "competence",
            "technologie",
            "outil",
            "langage",
            "framework",
            "python",
            "react",
            "fastapi",
            "sql",
            "javascript",
        )
    ):
        return "competences"
    return "general"


def _is_ambiguous(question: str, history: list[dict[str, str]]) -> bool:
    if history:
        return False
    tokens = re.findall(r"[\wÀ-ÿ-]{2,}", question)
    return len(tokens) <= 1


def _build_retrieval_query(question: str, history: list[dict[str, str]]) -> str:
    """Enrichit les questions de suivi avec le sujet de l'échange précédent."""
    if not history:
        return question
    tokens = re.findall(r"[\wÀ-ÿ-]{2,}", question)
    follow_up_markers = (
        "et ",
        "aussi",
        "également",
        "egalement",
        "ce ",
        "cette ",
        "il ",
        "elle ",
        "son ",
        "sa ",
        "ses ",
        "celui",
        "celle",
        "what about",
        "and ",
    )
    if len(tokens) <= 8 or any(marker in question.lower() for marker in follow_up_markers):
        previous = history[-1].get("question", "").strip()
        if previous:
            return f"{previous} {question}".strip()[:600]
    return question


def _page_label(page: int | None, section_label: str | None) -> str:
    if page:
        return f"Page {page}"
    if section_label:
        return section_label
    return "Page non disponible"


def _verify_quotation(quotation: str, chunks: list[dict[str, Any]]) -> dict[str, Any] | None:
    normalized_quote = normalize_for_comparison(quotation)
    if len(normalized_quote) < 8:
        return None
    for chunk in chunks:
        normalized_text = normalize_for_comparison(chunk.get("text", ""))
        if normalized_quote and normalized_quote in normalized_text:
            return chunk
    return None


def _validate_sources(
    raw_sources: Any,
    chunks: list[dict[str, Any]],
    limitations: list[str],
) -> list[SourceCitation]:
    citations: list[SourceCitation] = []
    if not isinstance(raw_sources, list):
        return citations

    unverified = 0
    for item in raw_sources[:6]:
        if not isinstance(item, dict):
            continue
        quotation_raw = item.get("quotation")
        quotation = str(quotation_raw).strip() if quotation_raw else ""
        explanation = str(item.get("explanation") or "").strip()
        if not explanation:
            explanation = "Passage jugé pertinent pour répondre à la question."

        matched_chunk = _verify_quotation(quotation, chunks) if quotation else None
        if matched_chunk is not None:
            page = matched_chunk.get("page_number")
            citations.append(
                SourceCitation(
                    document_name=str(matched_chunk.get("source_filename") or "document"),
                    page=page,
                    page_label=_page_label(page, matched_chunk.get("section_label")),
                    quotation=quotation,
                    explanation=explanation,
                    verified=True,
                )
            )
        else:
            unverified += 1
            citations.append(
                SourceCitation(
                    document_name="Citation non vérifiée",
                    page=None,
                    page_label="Page non disponible",
                    quotation=None,
                    explanation=(
                        "Cette référence n'a pas pu être confirmée dans les documents. Elle n'est "
                        "pas affichée comme citation exacte."
                    ),
                    verified=False,
                )
            )

    if unverified:
        limitations.append(
            f"{unverified} citation(s) proposée(s) n'ont pas pu être vérifiées dans les documents "
            "et ont été neutralisées."
        )
    return citations


async def answer_question(
    db: Session,
    candidate: Candidate,
    question: str,
    top_k: int | None = None,
    history_since: datetime | None = None,
) -> ChatResponse:
    settings = get_settings()
    job = candidate.job
    effective_top_k = top_k or settings.rag_top_k
    effective_top_k = max(1, min(effective_top_k, settings.rag_max_top_k))

    history = _recent_history(db, candidate, since=history_since)
    intent = _detect_intent(question)

    if _is_ambiguous(question, history):
        clarification = (
            "Votre question est trop imprécise pour être traitée de manière fiable. "
            "Précisez la compétence, l'expérience, la formation ou la certification que vous "
            "souhaitez vérifier dans les documents du candidat."
        )
        limitations = [
            "Aucune recherche documentaire n'a été lancée tant que la demande n'est pas clarifiée.",
            "L'absence de mention dans les documents disponibles ne signifie pas que la compétence est absente.",
        ]
        return ChatResponse(
            answer=clarification,
            sources=[],
            limitations=limitations,
            human_validation_message=HUMAN_VALIDATION_MESSAGE,
            model=settings.gemini_model,
            conversation_id=_save_conversation(db, candidate, question, clarification),
        )

    retrieval_query = _build_retrieval_query(question, history)
    embedding_service = EmbeddingService()
    vector_store = get_vector_store()
    llm = GeminiService()

    try:
        question_embedding = await embedding_service.embed_query(retrieval_query)
    except OllamaError as exc:
        raise RagError(
            "L'assistant est temporairement indisponible. Réessayez dans quelques instants.",
            status_code=503,
        ) from exc

    try:
        chunks = vector_store.search(
            query_embedding=question_embedding,
            job_id=job.id,
            candidate_id=candidate.id,
            top_k=effective_top_k,
        )
    except Exception as exc:  # noqa: BLE001
        raise RagError(
            "La recherche dans les documents du candidat a échoué. Réessayez ultérieurement.",
            status_code=503,
        ) from exc

    if not chunks:
        limitations = [
            "Aucun extrait pertinent n'a été retrouvé dans les documents de ce candidat.",
            "L'absence de mention dans les documents disponibles ne signifie pas que la compétence est absente.",
        ]
        return ChatResponse(
            answer=NO_EVIDENCE_ANSWER,
            sources=[],
            limitations=limitations,
            human_validation_message=HUMAN_VALIDATION_MESSAGE,
            model=settings.gemini_model,
            conversation_id=_save_conversation(db, candidate, question, NO_EVIDENCE_ANSWER),
        )

    user_prompt = build_user_prompt(
        question,
        chunks,
        history=history,
        intent=intent,
        job_title=job.title,
        job_description=job.description,
        required_criteria=_parse_job_criteria(job.required_criteria),
        preferred_criteria=_parse_job_criteria(job.preferred_criteria),
        candidate_reference=candidate.candidate_reference,
    )
    content = await llm.chat(
        [
            {"role": "system", "content": SYSTEM_PROMPT},
            {"role": "user", "content": user_prompt},
        ],
        json_mode=True,
    )

    parsed = _extract_json(content)
    limitations: list[str] = []
    if parsed is None:
        answer = content.strip()[:4000]
        raw_sources: Any = []
        limitations.append(
            "La réponse n'a pas respecté le format attendu. Les sources n'ont pas pu être "
            "validées automatiquement."
        )
    else:
        answer = str(parsed.get("answer") or "").strip()
        raw_sources = parsed.get("sources", [])
        raw_limitations = parsed.get("limitations", [])
        if isinstance(raw_limitations, list):
            limitations.extend(str(item).strip() for item in raw_limitations if str(item).strip())

    if not answer:
        answer = NO_EVIDENCE_ANSWER
        limitations.append("Aucune réponse exploitable n'a été générée.")

    if contains_decision_language(answer):
        answer = (
            "La formulation initialement générée contenait un vocabulaire de décision, de score "
            "ou de classement, incompatible avec les principes d'IA responsable. Elle a été neutralisée. "
            "L'application ne produit aucune recommandation de recrutement. "
            "Consultez les extraits sources pour une interprétation humaine."
        )
        limitations.append(
            "Une formulation à visée décisionnelle a été détectée et neutralisée automatiquement."
        )

    citations = _validate_sources(raw_sources, chunks, limitations)
    if not citations:
        limitations.append(
            "Aucune citation vérifiable n'a été fournie. Les extraits récupérés restent consultables "
            "comme contexte documentaire."
        )

    limitations.append(
        "Les citations exactes sont vérifiées par comparaison avec les documents. "
        "Une vérification humaine du document original reste nécessaire."
    )

    conversation_id = _save_conversation(db, candidate, question, answer)

    return ChatResponse(
        answer=answer,
        sources=citations,
        limitations=_deduplicate(limitations),
        human_validation_message=HUMAN_VALIDATION_MESSAGE,
        model=settings.gemini_model,
        conversation_id=conversation_id,
    )


def _deduplicate(items: list[str]) -> list[str]:
    seen: set[str] = set()
    result: list[str] = []
    for item in items:
        if item and item not in seen:
            seen.add(item)
            result.append(item)
    return result


def _save_conversation(
    db: Session,
    candidate: Candidate,
    question: str,
    answer: str,
) -> str | None:
    try:
        conversation = AssistantConversation(
            job_id=candidate.job_id,
            candidate_id=candidate.id,
            question=question[:2000],
            answer=answer[:8000],
        )
        db.add(conversation)
        db.commit()
        db.refresh(conversation)
        return conversation.id
    except Exception:  # noqa: BLE001
        db.rollback()
        return None
