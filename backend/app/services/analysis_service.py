"""Analyse par preuves des critères confirmés d'une offre.

Le résultat est une matrice de preuves, jamais un score ni un classement.
"""

from __future__ import annotations

import re
import unicodedata
from datetime import datetime, timezone
from typing import Any

from sqlalchemy.orm import Session

from app.models.candidate import Candidate
from app.schemas.assistant import (
    CandidateAnalysis,
    CriterionAnalysis,
    EvidenceStatus,
)
from app.services.embedding_service import EmbeddingService
from app.services.responsible_ai import HUMAN_VALIDATION_MESSAGE
from app.services.vector_store import get_vector_store

GENERIC_TERMS = {
    "avec",
    "dans",
    "pour",
    "les",
    "des",
    "une",
    "aux",
    "sur",
    "par",
    "est",
    "sont",
    "etre",
    "avoir",
    "plus",
    "tres",
    "bon",
    "bonne",
    "maitrise",
    "maitriser",
    "connaissance",
    "connaissances",
    "experience",
    "experiences",
    "competence",
    "competences",
    "capacite",
    "capacites",
    "niveau",
    "solide",
    "excellent",
    "excellente",
    "professionnel",
    "professionnelle",
    "requis",
    "requise",
    "obligatoire",
    "souhaite",
    "souhaitee",
    "minimum",
    "annees",
    "annee",
    "travail",
    "poste",
    "emploi",
}


def _normalize(value: str) -> str:
    value = unicodedata.normalize("NFKD", value)
    value = "".join(char for char in value if not unicodedata.combining(char))
    return re.sub(r"\s+", " ", value.lower()).strip()


def _significant_tokens(criterion: str) -> list[str]:
    normalized = _normalize(criterion)
    tokens = re.findall(r"[a-z0-9+#./-]{2,}", normalized)
    significant: list[str] = []
    for token in tokens:
        if token in GENERIC_TERMS:
            continue
        if len(token) < 2:
            continue
        significant.append(token)
    return significant or tokens


def _contains_token(text_normalized: str, token: str) -> bool:
    escaped = re.escape(token)
    return re.search(rf"(?<![a-z0-9]){escaped}(?![a-z0-9])", text_normalized) is not None


def _extract_quotation(text: str, tokens: list[str], phrase: str) -> str | None:
    sentences = re.split(r"(?<=[.!?])\s+|\n+", text)
    for sentence in sentences:
        normalized = _normalize(sentence)
        if phrase and phrase in normalized:
            return sentence.strip()[:700]
        if any(_contains_token(normalized, token) for token in tokens):
            return sentence.strip()[:700]
    stripped = text.strip()
    return stripped[:700] if stripped else None


def _page_label(page_number: int | None, section_label: str | None) -> str:
    if page_number:
        return f"Page {page_number}"
    if section_label:
        return section_label
    return "Page non disponible"


MATCH_EXACT = "exact"
MATCH_PARTIAL = "partial"
MATCH_NONE = "none"


def _classify_match(
    chunks: list[dict[str, Any]], criterion: str
) -> tuple[dict[str, Any] | None, str]:
    """Classe un critère selon la preuve textuelle réellement présente.

    Un simple voisinage sémantique ne constitue pas une preuve. Seuls une mention
    exacte (EVIDENCE_FOUND) ou une mention partielle (UNCERTAIN) sont retenues.
    Sans correspondance textuelle, le critère reste NOT_MENTIONED même lorsque
    ChromaDB renvoie des fragments voisins, ce qui est toujours le cas dès qu'un
    document est indexé.
    """
    tokens = _significant_tokens(criterion)
    phrase = _normalize(criterion)
    if not tokens:
        return None, MATCH_NONE

    for chunk in chunks:
        normalized_text = _normalize(chunk.get("text", ""))
        if phrase and phrase in normalized_text:
            return chunk, MATCH_EXACT
        if all(_contains_token(normalized_text, token) for token in tokens):
            return chunk, MATCH_EXACT

    for chunk in chunks:
        normalized_text = _normalize(chunk.get("text", ""))
        if any(_contains_token(normalized_text, token) for token in tokens):
            return chunk, MATCH_PARTIAL

    return None, MATCH_NONE


def _split_criteria(raw: str) -> list[str]:
    import json

    try:
        parsed = json.loads(raw or "[]")
    except json.JSONDecodeError:
        return []
    if not isinstance(parsed, list):
        return []
    return [str(item).strip() for item in parsed if str(item).strip()]


async def analyze_candidate(db: Session, candidate: Candidate) -> CandidateAnalysis:
    job = candidate.job
    criteria = _split_criteria(job.required_criteria)
    preferred = _split_criteria(job.preferred_criteria)
    all_criteria = criteria + [item for item in preferred if item not in criteria]

    embedding_service = EmbeddingService()
    vector_store = get_vector_store()

    results: list[CriterionAnalysis] = []
    missing: list[str] = []
    uncertain: list[str] = []

    if not all_criteria:
        return CandidateAnalysis(
            candidate_reference=candidate.candidate_reference,
            job_id=job.id,
            job_title=job.title,
            criteria_analysis=[],
            missing_information=[],
            uncertain_information=[],
            limitations=[
                "Aucun critère professionnel n'est défini pour cette offre.",
                "Ajoutez des critères puis relancez l'analyse.",
            ],
            human_validation_message=HUMAN_VALIDATION_MESSAGE,
            generated_at=datetime.now(timezone.utc),
        )

    for criterion in all_criteria:
        try:
            embedding = await embedding_service.embed_query(criterion)
            chunks = vector_store.search(
                query_embedding=embedding,
                job_id=job.id,
                candidate_id=candidate.id,
                top_k=4,
            )
        except Exception:  # noqa: BLE001
            chunks = []

        match, match_level = _classify_match(chunks, criterion)
        if match is not None and match_level == MATCH_EXACT:
            tokens = _significant_tokens(criterion)
            quotation = _extract_quotation(match.get("text", ""), tokens, _normalize(criterion))
            page_number = match.get("page_number")
            results.append(
                CriterionAnalysis(
                    criterion=criterion,
                    status=EvidenceStatus.EVIDENCE_FOUND,
                    evidence=quotation,
                    source=match.get("source_filename"),
                    page=page_number,
                    page_label=_page_label(page_number, match.get("section_label")),
                    explanation=(
                        "Le document contient une mention explicite de ce critère. "
                        "La citation est issue du passage retrouvé."
                    ),
                )
            )
        elif match is not None:
            tokens = _significant_tokens(criterion)
            quotation = _extract_quotation(match.get("text", ""), tokens, _normalize(criterion))
            page_number = match.get("page_number")
            uncertain.append(criterion)
            results.append(
                CriterionAnalysis(
                    criterion=criterion,
                    status=EvidenceStatus.UNCERTAIN,
                    evidence=quotation,
                    source=match.get("source_filename"),
                    page=page_number,
                    page_label=_page_label(page_number, match.get("section_label")),
                    explanation=(
                        "Le document contient une mention partielle du critère, sans preuve "
                        "explicite et complète. Une vérification humaine du passage est nécessaire."
                    ),
                )
            )
        else:
            missing.append(criterion)
            results.append(
                CriterionAnalysis(
                    criterion=criterion,
                    status=EvidenceStatus.NOT_MENTIONED,
                    evidence=None,
                    source=None,
                    page=None,
                    page_label="Page non disponible",
                    explanation=(
                        "Aucune mention explicite n'a été retrouvée dans les documents disponibles. "
                        "Cela ne signifie pas que le candidat ne possède pas cette compétence."
                    ),
                )
            )

    limitations = [
        "L'analyse repose uniquement sur les documents importés.",
        "Seuls les passages comportant une correspondance textuelle vérifiable sont présentés comme preuves.",
        "NOT_MENTIONED signifie « aucune mention explicite retrouvée », et non « compétence absente ».",
        "La détection de critères interdits par mots-clés ne constitue pas une évaluation complète d'équité.",
        "Aucun score, classement, rejet ou recommandation de recrutement n'est produit.",
    ]
    if missing:
        limitations.append(
            f"{len(missing)} critère(s) sans mention explicite : une vérification documentaire humaine est requise."
        )

    return CandidateAnalysis(
        candidate_reference=candidate.candidate_reference,
        job_id=job.id,
        job_title=job.title,
        criteria_analysis=results,
        missing_information=missing,
        uncertain_information=uncertain,
        limitations=limitations,
        human_validation_message=HUMAN_VALIDATION_MESSAGE,
        generated_at=datetime.now(timezone.utc),
    )
