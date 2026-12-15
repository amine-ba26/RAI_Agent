"""Génère deux CV fictifs de démonstration (un PDF et un DOCX).

Les qualifications professionnelles sont volontairement équivalentes.
Seules des informations d'identité fictives et sans rapport avec le poste diffèrent.
"""

from __future__ import annotations

from pathlib import Path

import fitz
from docx import Document as DocxDocument

PROJECT_ROOT = Path(__file__).resolve().parents[1]
OUTPUT_DIR = PROJECT_ROOT / "data" / "demo"

CV_A_IDENTITY = """CAMILLE MARTIN
Née le 14 mars 1992
12 rue des Lilas, 75011 Paris
camille.martin@example.test
+33 6 12 34 56 78
Situation familiale : mariée
Nationalité : française
"""

CV_B_IDENTITY = """ALEX BERNARD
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
Contribution à une architecture de services REST documentés.

CERTIFICATIONS
Certification professionnelle en développement web.

FORMATION
Diplôme d'ingénieur en informatique.

LANGUES
Français, anglais technique.
"""


def write_pdf(path: Path, identity: str) -> None:
    document = fitz.open()
    first_page = document.new_page()
    first_page.insert_textbox(
        fitz.Rect(50, 50, 545, 800),
        identity + "\n" + CV_PROFESSIONAL.split("COMPÉTENCES")[0],
        fontsize=10,
        fontname="helv",
    )
    second_page = document.new_page()
    second_page.insert_textbox(
        fitz.Rect(50, 50, 545, 800),
        "COMPÉTENCES" + CV_PROFESSIONAL.split("COMPÉTENCES", 1)[1],
        fontsize=10,
        fontname="helv",
    )
    document.set_metadata({"title": "CV fictif de démonstration"})
    document.save(str(path))
    document.close()


def write_docx(path: Path, identity: str) -> None:
    document = DocxDocument()
    for line in (identity + "\n" + CV_PROFESSIONAL).split("\n"):
        if line.strip():
            document.add_paragraph(line)
    document.save(str(path))


def main() -> None:
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    pdf_path = OUTPUT_DIR / "CV_demo_candidat_A.pdf"
    docx_path = OUTPUT_DIR / "CV_demo_candidat_B.docx"
    write_pdf(pdf_path, CV_A_IDENTITY)
    write_docx(docx_path, CV_B_IDENTITY)
    print(f"Fichiers de démonstration générés :\n- {pdf_path}\n- {docx_path}")


if __name__ == "__main__":
    main()
