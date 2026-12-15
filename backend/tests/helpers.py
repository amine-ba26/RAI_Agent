"""Générateurs de documents fictifs pour les tests (aucune donnée réelle)."""

from __future__ import annotations

from pathlib import Path

import fitz
from docx import Document as DocxDocument

CV_IDENTITY_A = """CAMILLE MARTIN
Née le 14 mars 1992
12 rue des Lilas, 75011 Paris
camille.martin@example.test
+33 6 12 34 56 78
Situation familiale : mariée
Nationalité : française
"""

CV_IDENTITY_B = """ALEX BERNARD
Né le 2 septembre 1987
48 avenue des Peupliers, 69003 Lyon
alex.bernard@example.test
+33 6 98 76 54 32
Situation familiale : célibataire
Nationalité : belge
"""

CV_PROFESSIONAL = """PROFIL PROFESSIONNEL
Développeur full stack avec six années d'expérience dans la conception
d'applications web et d'API REST.

COMPÉTENCES
Python, FastAPI, React, JavaScript, SQL, REST APIs.

EXPÉRIENCE
Développement d'une API en Python avec FastAPI pour une plateforme
de gestion documentaire.
Création d'interfaces React et JavaScript connectées à des services REST.

PROJETS
Mise en place d'une base de données SQL et de tests automatisés.

CERTIFICATIONS
Certification professionnelle en développement web.

FORMATION
Diplôme d'ingénieur en informatique.
"""

CV_A_PAGES = [
    CV_IDENTITY_A + "\n" + CV_PROFESSIONAL.split("COMPÉTENCES")[0],
    "COMPÉTENCES\n" + CV_PROFESSIONAL.split("COMPÉTENCES", 1)[1],
]

CV_B_PARAGRAPHS = [
    line
    for line in (CV_IDENTITY_B + "\n" + CV_PROFESSIONAL).split("\n")
    if line.strip()
]


def build_pdf(path: Path, pages: list[str]) -> Path:
    document = fitz.open()
    for text in pages:
        page = document.new_page()
        page.insert_textbox(
            fitz.Rect(50, 50, 545, 800),
            text,
            fontsize=10,
            fontname="helv",
        )
    document.save(str(path))
    document.close()
    return path


def build_docx(path: Path, paragraphs: list[str]) -> Path:
    document = DocxDocument()
    for paragraph in paragraphs:
        document.add_paragraph(paragraph)
    document.save(str(path))
    return path


def build_blank_pdf(path: Path) -> Path:
    document = fitz.open()
    document.new_page()
    document.save(str(path))
    document.close()
    return path
