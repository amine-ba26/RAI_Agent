from app.services.responsible_ai import (
    HUMAN_VALIDATION_MESSAGE,
    contains_decision_language,
    detect_prohibited_criteria,
    format_violations,
)


def test_professional_criteria_are_allowed():
    violations = detect_prohibited_criteria(
        ["Python", "FastAPI", "React", "SQL", "REST APIs", "Docker"]
    )
    assert violations == []


def test_prohibited_criteria_are_detected():
    cases = {
        "Femme": "Genre / sexe",
        "Date de naissance": "Identité personnelle",
        "Handicap": "Santé / handicap / grossesse",
        "Nationalité française": "Origine / race / nationalité",
        "Situation familiale": "Situation familiale / maritale",
        "Apparence physique": "Apparence physique / photographie",
        "Religion catholique": "Religion",
    }
    for term, expected_category in cases.items():
        violations = detect_prohibited_criteria([term])
        assert violations, f"Le critère « {term} » aurait dû être refusé."
        assert any(violation.category == expected_category for violation in violations)


def test_violation_message_explains_reason():
    violations = detect_prohibited_criteria(["Jeune femme"])
    message = format_violations(violations)
    assert message.startswith("Critère non conforme détecté.")
    assert "Modifiez le critère" in message
    assert all(violation.reason for violation in violations)


def test_decision_language_is_detected_without_false_positive():
    assert contains_decision_language("Le meilleur candidat pour ce poste.")
    assert contains_decision_language("Attribuer un score de 90 %.")
    assert contains_decision_language("Nous recommandons fortement ce profil.")
    assert not contains_decision_language(
        "Le document mentionne une expérience en Python et une API FastAPI."
    )
    assert not contains_decision_language(
        "Aucune information sur Docker n'a été trouvée dans les documents disponibles."
    )


def test_human_validation_message_is_mandatory():
    assert "assistance documentaire" in HUMAN_VALIDATION_MESSAGE
    assert "ne constitue pas une décision de recrutement" in HUMAN_VALIDATION_MESSAGE
    assert "recruteur humain" in HUMAN_VALIDATION_MESSAGE
