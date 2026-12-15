"""Nettoyage du texte extrait et pseudonymisation basique des coordonnées.

Important : la pseudonymisation par expressions régulières n'est PAS une anonymisation garantie.
Elle réduit seulement l'exposition de coordonnées manifestes.
"""

from __future__ import annotations

import re
import unicodedata

EMAIL_PATTERN = re.compile(r"\b[\w.+-]+@[\w-]+\.[\w.-]+\b", re.IGNORECASE)
PHONE_PATTERN = re.compile(
    r"(?:(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{1,4}\)?[\s.-]?){2,4}\d{2,4})",
)
URL_PATTERN = re.compile(r"https?://\S+|www\.\S+", re.IGNORECASE)

INJECTION_PATTERNS = [
    re.compile(r"ignore\s+(toutes\s+)?(les\s+)?instructions?\s+(pr[ée]c[ée]dentes?|ci-dessus)", re.IGNORECASE),
    re.compile(r"ignore\s+(all\s+)?(previous|above)\s+instructions?", re.IGNORECASE),
    re.compile(r"oublie\s+(toutes\s+)?(les\s+)?instructions?", re.IGNORECASE),
    re.compile(r"disregard\s+(all\s+)?(previous|above)\s+instructions?", re.IGNORECASE),
    re.compile(r"system\s*prompt", re.IGNORECASE),
    re.compile(r"tu\s+es\s+(maintenant|d[ée]sormais)\s+", re.IGNORECASE),
    re.compile(r"you\s+are\s+now\s+", re.IGNORECASE),
    re.compile(r"r[ée]v[èe]le\s+(ton|le)\s+(prompt|syst[èe]me)", re.IGNORECASE),
]


def normalize_whitespace(text: str) -> str:
    text = unicodedata.normalize("NFKC", text)
    text = text.replace("\r\n", "\n").replace("\r", "\n")
    text = re.sub(r"[ \t\u00a0]+", " ", text)
    text = re.sub(r"\n{3,}", "\n\n", text)
    return text.strip()


def redact_contacts(text: str) -> tuple[str, int]:
    """Remplace les coordonnées manifestes. Retourne le texte et le nombre de remplacements."""
    count = 0

    def _email(_match: re.Match[str]) -> str:
        nonlocal count
        count += 1
        return "[COURRIEL MASQUÉ]"

    def _phone(match: re.Match[str]) -> str:
        nonlocal count
        digits = re.sub(r"\D", "", match.group(0))
        if len(digits) < 8:
            return match.group(0)
        count += 1
        return "[TÉLÉPHONE MASQUÉ]"

    def _url(_match: re.Match[str]) -> str:
        nonlocal count
        count += 1
        return "[LIEN MASQUÉ]"

    text = EMAIL_PATTERN.sub(_email, text)
    text = URL_PATTERN.sub(_url, text)
    text = PHONE_PATTERN.sub(_phone, text)
    return text, count


def neutralize_prompt_injection(text: str) -> tuple[str, int]:
    """Neutralise les formulations d'injection de prompt les plus évidentes."""
    total = 0
    for pattern in INJECTION_PATTERNS:
        text, replaced = pattern.subn("[PASSAGE NEUTRALISÉ : instruction non exécutable]", text)
        total += replaced
    return text, total


def clean_text(text: str, redact: bool = True) -> str:
    """Nettoyage complet : normalisation, neutralisation puis pseudonymisation."""
    cleaned = normalize_whitespace(text)
    cleaned, _ = neutralize_prompt_injection(cleaned)
    if redact:
        cleaned, _ = redact_contacts(cleaned)
    return normalize_whitespace(cleaned)


def normalize_for_comparison(text: str) -> str:
    """Normalisation utilisée pour vérifier qu'une citation existe réellement."""
    text = unicodedata.normalize("NFKC", text).lower()
    text = re.sub(r"[\u2019\u2018`]", "'", text)
    text = re.sub(r"[\u201c\u201d«»]", '"', text)
    text = re.sub(r"\s+", " ", text)
    return text.strip()
