"""Contrôles d'IA responsable : critères interdits et garde-fous de contenu.

Les vérifications par mots-clés sont volontairement simples. Elles ne constituent PAS
une évaluation complète d'équité et ne garantissent aucune conformité juridique.
"""

from __future__ import annotations

import re
import unicodedata
from dataclasses import dataclass

HUMAN_VALIDATION_MESSAGE = (
    "Cette analyse est une assistance documentaire générée par une intelligence artificielle. "
    "Elle ne constitue pas une décision de recrutement. Les informations doivent être vérifiées "
    "et interprétées par un recruteur humain."
)
HUMAN_VALIDATION_REQUIRED = "Validation humaine requise."


@dataclass
class ProhibitedCriterion:
    term: str
    category: str
    reason: str


def _normalize(value: str) -> str:
    value = unicodedata.normalize("NFKD", value)
    value = "".join(char for char in value if not unicodedata.combining(char))
    return re.sub(r"\s+", " ", value.lower()).strip()


PROHIBITED_PATTERNS: list[tuple[str, str, str, str]] = [
    ("genre", r"\b(genre|sexe|homme|femme|masculin|feminin)\b",
     "Genre / sexe", "Le genre ou le sexe ne sont pas des critères professionnels pertinents."),
    ("age", r"\b(age|jeune|jeunesse|trentenaire|quadragenaire)\b|\bmoins de \d+ ans\b|\bplus de \d+ ans\b",
     "Âge", "L'âge, l'expérience exprimée en âge ou les proxys générationnels ne doivent pas être utilisés."),
    ("origine", r"\b(origine ethnique|origine nationale|origine sociale|pays d'origine|ethnie|ethnique|race(?!\s+condition)|racial|nationalite|immigre|immigree)\b",
     "Origine / race / nationalité", "L'origine, la race, l'ethnicité ou la nationalité sont des caractéristiques protégées."),
    ("religion", r"\b(religion|religieux|religieuse|catholique|musulman|musulmane|juif|juive|chretien|chretienne)\b",
     "Religion", "La religion ou les convictions ne doivent jamais influencer l'analyse."),
    ("politique", r"\b(opinion politique|opinions politiques|parti politique|convictions politiques)\b",
     "Opinions politiques", "Les opinions politiques sont des données sensibles sans lien avec les compétences."),
    ("orientation", r"\b(orientation sexuelle|homosexuel|homosexuelle|heterosexuel|heterosexuelle)\b",
     "Orientation sexuelle", "L'orientation sexuelle est une donnée strictement privée et protégée."),
    ("sante", r"\b(sante|maladie|maladif|handicap|handicape|handicapee|invalidite|grossesse|enceinte)\b",
     "Santé / handicap / grossesse", "L'état de santé, le handicap ou la grossesse ne sont pas des critères professionnels."),
    ("famille", r"\b(situation familiale|situation maritale|marital|marie|mariee|celibataire|enfants a charge|parentalite)\b",
     "Situation familiale / maritale", "La situation familiale ou maritale est protégée et sans rapport avec la compétence."),
    ("apparence", r"\b(apparence physique|apparence|beaute|photographie|photo)\b",
     "Apparence physique / photographie", "L'apparence physique ou la photographie ne doivent pas être évaluées."),
    ("adresse", r"\b(adresse postale|adresse personnelle|code postal|domicile|lieu de residence)\b",
     "Adresse / localisation personnelle", "L'adresse personnelle ne doit pas servir à estimer l'adéquation d'un candidat."),
    ("identite", r"\b(nom de famille|prenom|etat civil|date de naissance)\b",
     "Identité personnelle", "Le nom, le prénom ou la date de naissance ne doivent pas être utilisés comme critères."),
]

COMPILED_PATTERNS = [
    (re.compile(pattern), category, reason)
    for _key, pattern, category, reason in PROHIBITED_PATTERNS
]


def detect_prohibited_criteria(texts: list[str]) -> list[ProhibitedCriterion]:
    """Détecte des critères explicitement interdits dans une liste de textes."""
    violations: list[ProhibitedCriterion] = []
    seen: set[tuple[str, str]] = set()
    for raw in texts:
        if not raw or not raw.strip():
            continue
        normalized = _normalize(raw)
        for regex, category, reason in COMPILED_PATTERNS:
            match = regex.search(normalized)
            if not match:
                continue
            key = (normalized, category)
            if key in seen:
                continue
            seen.add(key)
            violations.append(
                ProhibitedCriterion(
                    term=raw.strip(),
                    category=category,
                    reason=reason,
                )
            )
    return violations


def format_violations(violations: list[ProhibitedCriterion]) -> str:
    parts = [
        f"« {violation.term} » ({violation.category}) : {violation.reason}"
        for violation in violations
    ]
    return (
        "Critère non conforme détecté. "
        + " | ".join(parts)
        + " Modifiez le critère pour qu'il porte uniquement sur des compétences ou des exigences professionnelles."
    )


def contains_decision_language(text: str) -> bool:
    """Détecte un vocabulaire de décision ou de classement dans une réponse générée."""
    normalized = _normalize(text)
    patterns = [
        r"\bmeilleur candidat\b",
        r"\bmeilleure candidate\b",
        r"\bclassement\b",
        r"\bscore\b",
        r"\bnote sur\b",
        r"\brecommand(e|ons|ation)\b",
        r"\bretenir\b",
        r"\brejeter\b",
        r"\brecruter\b",
        r"\bexcellent candidat\b",
        r"\bmauvais candidat\b",
        r"\bfortement recommande\b",
    ]
    return any(re.search(pattern, normalized) for pattern in patterns)
