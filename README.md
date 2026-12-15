# ResponsibleRecruit AI

Assistant de recrutement responsable fondé sur la RAG, Gemini et une supervision humaine obligatoire.

> **Prototype académique.** Cette application n'a pas été certifiée pour une utilisation de recrutement en production. Elle organise des preuves documentaires ; les décisions d'acceptation ou de refus appartiennent exclusivement à un recruteur humain.

---

## 1. Introduction

ResponsibleRecruit AI propose un espace recruteur et un espace candidat. Les candidats peuvent :

- créer un compte, consulter les offres ouvertes et postuler avec un CV PDF ou DOCX ;
- suivre l'état de leurs candidatures dans leur tableau de bord.

Les recruteurs peuvent :

- créer et gérer des offres d'emploi ;
- définir des critères exclusivement professionnels ;
- importer des CV au format PDF ou DOCX ;
- extraire, nettoyer, découper et indexer les documents ;
- rechercher sémantiquement des passages dans les CV ;
- dialoguer avec un assistant RAG Gemini ;
- enregistrer une décision humaine d'acceptation ou de refus et la rendre visible au candidat ;
- générer une matrice de preuves par critère, avec citations et références ;
- identifier les informations absentes ou ambiguës ;
- supprimer les documents, candidatures et vecteurs associés.

Toute l'interface, les messages et la documentation sont en français.

---

## 2. Objectifs du projet

1. Démontrer un pipeline RAG fondé sur Gemini et une base Supabase.
2. Appliquer des principes d'IA responsable dans le backend, les prompts, la base de données et l'interface.
3. Aider le recruteur à structurer des preuves documentaires, sans automatiser la décision.
4. Rester exécutable rapidement dans un contexte académique, avec une architecture simple.

L'application est une **assistance documentaire**. Elle ne sélectionne, ne rejette, ne classe et ne recommande aucun candidat.

---

## 3. Principes d'IA responsable implémentés

- **Équité et non-discrimination** : validation des critères professionnels et refus des critères sensibles explicites (genre, âge, origine, religion, santé, handicap, situation familiale, apparence, adresse, etc.).
- **Décision humaine** : aucun score, classement, probabilité de réussite ou recommandation automatisée ; seul un recruteur peut accepter ou refuser une candidature.
- **Supervision humaine** : chaque analyse affiche la mention « Validation humaine requise » et le message obligatoire d'assistance documentaire.
- **Transparence et explicabilité** : citations, nom du document, page lorsqu'elle existe, explication, informations manquantes, ambiguïtés et limites.
- **Confidentialité** : authentification par rôle, contrôle d'accès côté API, pseudonymisation basique des coordonnées et suppression des fichiers et des vecteurs. Les extraits envoyés à l'assistant sont traités par Gemini.
- **Protection contre l'injection de prompt** : les CV et offres sont traités comme des contenus non fiables ; les instructions qu'ils contiennent sont neutralisées et jamais exécutées.
- **Traçabilité** : identifiants internes, conversations persistées dans Supabase, métadonnées d'indexation et sources consultables.

Les statuts d'analyse sont :

| Statut | Signification |
| --- | --- |
| `EVIDENCE_FOUND` | Une mention explicite a été retrouvée. |
| `NOT_MENTIONED` | Aucune mention explicite n'a été retrouvée. Cela ne signifie pas que la compétence est absente. |
| `UNCERTAIN` | Un passage proche existe, mais la mention reste ambiguë. |

**Important :** les vérifications par mots-clés et les expressions régulières ne constituent ni une évaluation complète d'équité ni une anonymisation garantie. Aucune conformité juridique n'est certifiée.

---

## 4. Architecture

```text
React + Vite (frontend)
        |
        | REST API / JSON
        |
FastAPI (backend monolithique)
        |
        |-- SQLAlchemy --> PostgreSQL Supabase (données relationnelles)
        |
        |-- ChromaDB --> index vectoriel persistant
        |
        |-- Gemini --> chat et suggestions IA
        |-- Ollama --> embeddings documentaires
        |
        |-- Supabase Auth --> sessions et identités
```

Responsabilités :

- **Frontend** : navigation, dashboard, formulaires, gestion des offres et candidatures, import de CV, assistant, matrice de preuves, pages IA responsable et paramètres.
- **FastAPI** : validation, contrôle des relations, traitement documentaire, contrôles d'IA responsable, orchestration RAG, vérification des citations.
- **Base SQL** : offres, candidatures, métadonnées de documents, conversations.
- **ChromaDB** : fragments de texte, embeddings et métadonnées filtrées par offre et candidature.
- **Gemini** : génération des réponses et suggestions IA à partir des passages récupérés.
- **Ollama** : génération locale des embeddings documentaires uniquement.
- **Supabase** : PostgreSQL et authentification. Les contrôles d'accès aux données sont faits par l'API FastAPI.

Voir `PROJECT_ARCHITECTURE.md` pour le détail des flux et des décisions techniques.

---

## 5. Technologies

**Frontend**

- React 18, Vite, JavaScript
- Tailwind CSS
- React Router
- Lucide React
- Supabase JS Auth
- Fetch API et XMLHttpRequest pour la progression d'upload

**Backend**

- Python 3.10+ (testé avec Python 3.12)
- FastAPI, Uvicorn, Pydantic
- SQLAlchemy
- PostgreSQL Supabase via SQLAlchemy
- Supabase Auth
- PyMuPDF (PDF), python-docx (DOCX)
- httpx pour Gemini et Ollama Embeddings
- ChromaDB
- pytest

**IA**

- Chat : Gemini (`gemini-2.5-flash` par défaut)
- Embeddings : Ollama (`embeddinggemma` par défaut)

Aucun framework RAG externe (LangChain, LlamaIndex) n'est utilisé. Aucun Docker ni microservice.

---

## 6. Choix de la base de données

**PostgreSQL Supabase avec SQLAlchemy est la base par défaut.**

La base PostgreSQL Supabase stocke les offres, les candidatures, leurs statuts, les documents et les conversations. Les comptes sont gérés par Supabase Auth. L'API FastAPI vérifie les jetons et les rôles avant chaque opération ; la clé `service_role` ne doit jamais être exposée au frontend.

Renseignez l'URL de connexion PostgreSQL du tableau de bord Supabase dans `DATABASE_URL` :

```env
DATABASE_URL=postgresql+psycopg://postgres:[DB_PASSWORD]@db.[PROJECT_REF].supabase.co:5432/postgres?sslmode=require
```

Utilisez le mot de passe de base de données du projet et encodez ses caractères spéciaux dans l'URL. ChromaDB demeure séparé pour la recherche vectorielle.

---

## 7. Structure du projet

```text
RAI_AGENT/
├── backend/
│   ├── app/
│   │   ├── main.py
│   │   ├── core/                  # configuration, base SQLAlchemy
│   │   ├── models/                # Job, Candidate, Document, Conversation
│   │   ├── schemas/               # schémas Pydantic
│   │   ├── routers/               # jobs, candidates, documents, assistant, santé, dashboard
│   │   ├── services/              # parsing, nettoyage, chunking, embeddings, Chroma, RAG, LLM, analyse, IA responsable
│   │   └── prompts/               # prompts système, RAG et suggestions
│   ├── tests/                     # Tests pytest et fixtures générées
│   ├── pytest.ini
│   ├── requirements.txt
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── components/            # layout, UI réutilisable, dashboard, jobs, documents, candidates, assistant, RAI
│   │   ├── pages/                 # Login, CandidatePortal et pages recruteur
│   │   ├── services/api.js        # client API central
│   │   ├── utils/                 # formatage, constantes, classes
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── package.json
│   └── .env.example
├── data/
│   ├── uploads/                   # fichiers importés (local)
│   ├── chroma/                    # index ChromaDB persistant
│   └── demo/                      # deux CV fictifs de démonstration
├── scripts/
│   └── generate_demo_files.py
├── README.md
├── PROJECT_ARCHITECTURE.md
└── .gitignore
```

---

## 8. Prérequis

- Python 3.10 ou supérieur.
- Node.js 18 ou supérieur et npm.
- Un projet Supabase avec PostgreSQL et Auth configurés.
- Une clé API Gemini.
- Ollama installé et démarré pour le modèle d'embeddings documentaire.

---

## 9. Installation

Depuis la racine du projet :

```bash
python -m venv .venv
```

**Linux / macOS**

```bash
source .venv/bin/activate
```

**Windows PowerShell**

```powershell
.venv\Scripts\Activate.ps1
```

**Windows CMD**

```bat
.venv\Scripts\activate.bat
```

Ensuite :

```bash
pip install -r backend/requirements.txt
cd frontend && npm install && cd ..
cd frontend
npm install
cd ..
```

> Les commandes ci-dessus utilisent un environnement virtuel unique à la racine. Il est aussi possible de créer `backend/.venv`, puis d'installer `backend/requirements.txt` depuis le dossier `backend/`. Le fichier `.gitignore` exclut les deux emplacements.

---

## 10. Installation d'Ollama pour les embeddings

Télécharger et installer Ollama depuis <https://ollama.com>, puis démarrer le service si vous utilisez les embeddings locaux :

```bash
ollama serve
```

Sous Windows et macOS, l'application Ollama démarre généralement automatiquement. Vérifier avec :

```bash
ollama list
```

---

## 11. Téléchargement du modèle d'embeddings

```bash
ollama pull embeddinggemma
```

Le chat et les suggestions sont générés par Gemini. Ollama est utilisé uniquement pour les vecteurs de recherche. Le nom de modèle d'embeddings est configurable via `OLLAMA_EMBED_MODEL`.

---

## 12. Configuration du backend

Créer le fichier d'environnement :

**Linux / macOS**

```bash
cp backend/.env.example backend/.env
```

**Windows PowerShell**

```powershell
Copy-Item backend\.env.example backend\.env
```

Variables principales :

```env
DATABASE_URL=postgresql+psycopg://postgres:[DB_PASSWORD]@db.[PROJECT_REF].supabase.co:5432/postgres
SUPABASE_URL=https://[PROJECT_REF].supabase.co
SUPABASE_ANON_KEY=[SUPABASE_PUBLISHABLE_OR_ANON_KEY]

GEMINI_API_KEY=your_gemini_api_key
GEMINI_MODEL=gemini-2.5-flash
GEMINI_TIMEOUT_SECONDS=120
GEMINI_TEMPERATURE=0.1

OLLAMA_BASE_URL=http://localhost:11434
OLLAMA_EMBED_MODEL=embeddinggemma
OLLAMA_TIMEOUT_SECONDS=300

CHROMA_PERSIST_DIRECTORY=./data/chroma
CHROMA_COLLECTION_NAME=recruitment_documents

UPLOAD_DIRECTORY=./data/uploads
MAX_UPLOAD_SIZE_MB=10

RAG_TOP_K=5
RAG_MAX_TOP_K=20
CHUNK_SIZE=900
CHUNK_OVERLAP=120

CORS_ORIGINS=http://localhost:5173,http://127.0.0.1:5173
```

Les valeurs Supabase et Gemini sont obligatoires pour l'authentification, les données partagées et le chat. Les tables de la base PostgreSQL sont initialisées au démarrage. N'ajoutez jamais de clé `service_role` ou de clé Gemini au frontend.

---

## 13. Configuration du frontend

Créer le fichier d'environnement :

**Linux / macOS**

```bash
cp frontend/.env.example frontend/.env
```

**Windows PowerShell**

```powershell
Copy-Item frontend\.env.example frontend\.env
```

Contenu :

```env
VITE_API_URL=http://localhost:8000/api
VITE_SUPABASE_URL=https://[PROJECT_REF].supabase.co
VITE_SUPABASE_ANON_KEY=[SUPABASE_PUBLISHABLE_OR_ANON_KEY]
```

Les comptes candidat peuvent s'inscrire depuis la page de connexion. Les comptes recruteur doivent être provisionnés par un administrateur de confiance avec `app_metadata.role = "recruiter"` dans Supabase Auth ; le rôle ne peut pas être choisi lors d'une inscription publique. Pour promouvoir un compte existant, un administrateur peut exécuter dans le SQL Editor Supabase :

```sql
UPDATE auth.users
SET raw_app_meta_data = COALESCE(raw_app_meta_data, '{}'::jsonb) || '{"role":"recruiter"}'::jsonb
WHERE email = 'recruiter@example.com';
```

Remplacez l'adresse par celle du compte créé. Le recruteur doit ensuite se déconnecter et se reconnecter pour actualiser son rôle. N'exécutez pas cette commande depuis le navigateur.

Dans **Supabase Auth → URL Configuration**, ajoutez `http://localhost:5173` aux URLs de redirection autorisées, puis ajoutez l'URL de production au déploiement.

---

## 14. Variables d'environnement

| Variable | Valeur par défaut | Rôle |
| --- | --- | --- |
| `DATABASE_URL` | URL Supabase PostgreSQL | Base relationnelle SQLAlchemy |
| `SUPABASE_URL` | URL du projet | Vérification des sessions Auth côté serveur |
| `SUPABASE_ANON_KEY` | Clé publique du projet | Vérification Supabase Auth côté serveur |
| `GEMINI_API_KEY` | À renseigner | Clé privée du modèle de chat, backend seulement |
| `GEMINI_MODEL` | `gemini-2.5-flash` | Modèle de génération |
| `GEMINI_TIMEOUT_SECONDS` | `120` | Délai maximal Gemini |
| `GEMINI_TEMPERATURE` | `0.1` | Température par défaut du chat |
| `OLLAMA_BASE_URL` | `http://localhost:11434` | Service local d'embeddings |
| `OLLAMA_EMBED_MODEL` | `embeddinggemma` | Modèle d'embeddings |
| `OLLAMA_TIMEOUT_SECONDS` | `120` | Délai maximal Ollama |
| `CHROMA_PERSIST_DIRECTORY` | `./data/chroma` | Stockage vectoriel |
| `CHROMA_COLLECTION_NAME` | `recruitment_documents` | Collection ChromaDB |
| `UPLOAD_DIRECTORY` | `./data/uploads` | Fichiers importés |
| `MAX_UPLOAD_SIZE_MB` | `10` | Taille maximale par fichier |
| `RAG_TOP_K` | `5` | Fragments récupérés par défaut |
| `RAG_MAX_TOP_K` | `20` | Plafond du top_k |
| `CHUNK_SIZE` | `900` | Taille des fragments (caractères) |
| `CHUNK_OVERLAP` | `120` | Chevauchement |
| `CORS_ORIGINS` | `http://localhost:5173,...` | Origines frontend autorisées |
| `VITE_API_URL` | `http://localhost:8000/api` | URL de l'API côté frontend |
| `VITE_SUPABASE_URL` | URL du projet | Authentification frontend |
| `VITE_SUPABASE_ANON_KEY` | Clé publique du projet | Authentification frontend (jamais la clé `service_role`) |

Ne publiez jamais `GEMINI_API_KEY` ni les identifiants PostgreSQL. La clé publique Supabase peut être présente dans le frontend ; l'API applique les rôles et les contrôles d'accès.

---

## 15. Exécution de l'application

**Terminal 1 — backend** (environnement virtuel activé, depuis la racine) :

```bash
cd backend
uvicorn app.main:app --reload --port 8000
```

Documentation interactive : <http://localhost:8000/docs>

**Terminal 2 — frontend** :

```bash
cd frontend
npm run dev
```

Interface : <http://localhost:5173>

En cas d'indisponibilité de Gemini, l'application reste accessible mais le chat et les suggestions signalent clairement l'erreur. L'indexation des CV nécessite Ollama pour les embeddings.

---

## 16. Fonctionnement du RAG

```text
Question du recruteur
        |
Validation de l'offre et de la candidature (relations SQL)
        |
Embedding de la question via Ollama
        |
Recherche sémantique dans ChromaDB
        |
Filtres stricts job_id + candidate_id
        |
Top 5 fragments (configurable)
        |
Prompt système + contexte délimité
        |
Modèle de chat Gemini (température basse, réponse JSON)
        |
Validation JSON / neutralisation du vocabulaire décisionnel
        |
Vérification des citations contre les fragments récupérés
        |
Réponse + sources + limites + validation humaine
```

Règles essentielles :

- une question sur une candidature ne peut jamais récupérer les documents d'une autre candidature ;
- une question sur une offre ne peut jamais accéder aux documents d'une autre offre ;
- l'isolation est appliquée côté FastAPI et ChromaDB, pas uniquement dans l'interface ;
- si aucun extrait pertinent n'est trouvé : `Information non trouvée dans les documents disponibles.` ;
- une citation non vérifiable n'est jamais affichée comme citation exacte ;
- le numéro de page affiché provient des métadonnées du fragment, jamais du modèle.

---

## 17. Endpoints API

| Méthode | Route | Description |
| --- | --- | --- |
| `GET` | `/api/health` | Santé du backend, SQL, ChromaDB, Gemini et stockage |
| `GET` | `/api/dashboard` | Métriques et activités réelles |
| `POST` | `/api/jobs` | Créer une offre |
| `GET` | `/api/jobs` | Lister/rechercher les offres |
| `GET` | `/api/candidate/jobs` | Offres ouvertes visibles par un candidat |
| `GET` | `/api/jobs/{job_id}` | Détail d'une offre |
| `PUT` | `/api/jobs/{job_id}` | Modifier une offre |
| `DELETE` | `/api/jobs/{job_id}` | Supprimer une offre et ses données |
| `POST` | `/api/jobs/suggest-criteria` | Suggestions IA à valider humainement |
| `POST` | `/api/jobs/{job_id}/candidates` | Créer une candidature |
| `GET` | `/api/candidate/applications` | Candidatures du candidat connecté et leur décision |
| `GET` | `/api/jobs/{job_id}/candidates` | Candidatures d'une offre |
| `GET` | `/api/candidates` | Toutes les candidatures |
| `GET` | `/api/candidates/{candidate_id}` | Détail d'une candidature |
| `DELETE` | `/api/candidates/{candidate_id}` | Supprimer une candidature |
| `PATCH` | `/api/candidates/{candidate_id}/status` | Enregistrer une décision humaine de recruteur |
| `POST` | `/api/candidates/{candidate_id}/analyze` | Matrice de preuves |
| `POST` | `/api/candidates/{candidate_id}/documents` | Importer un CV |
| `GET` | `/api/candidates/{candidate_id}/documents` | Lister les documents |
| `POST` | `/api/documents/{document_id}/reprocess` | Relancer le traitement |
| `DELETE` | `/api/documents/{document_id}` | Supprimer fichier, métadonnées et vecteurs |
| `POST` | `/api/assistant/chat` | Question RAG filtrée |
| `GET` | `/api/assistant/conversations` | Historique local |

Les erreurs sont structurées et renvoyées avec des codes métier, par exemple :

```json
{
  "detail": {
    "code": "CRITERE_INTERDIT",
    "message": "Critère non conforme détecté...",
    "violations": []
  }
}
```

---

## 18. Tests

Depuis `backend/` avec l'environnement virtuel activé :

```bash
python -m pytest -q
```

Les tests unitaires utilisent des CV fictifs et des services externes simulés. Les tests d'intégration API nécessitent `TEST_DATABASE_URL` pointant vers un projet PostgreSQL de test jetable ; sans cette variable, ils sont ignorés. Ne pointez jamais les tests vers une base de production. ChromaDB utilise un répertoire temporaire.

- création et listing des offres ;
- rejet des critères interdits ;
- création et isolation des candidatures ;
- extraction PDF et DOCX ;
- rejet des fichiers non pris en charge et des PDF scannés ;
- limite de taille ;
- chunking et conservation des pages ;
- indexation ChromaDB et filtres de métadonnées ;
- suppression des documents et vecteurs ;
- validation des citations et neutralisation des inventions ;
- comportement sans preuve ;
- analyse par preuves et absence de score ;
- garde-fous d'IA responsable ;
- santé et dashboard.

Les tests couvrent également l'accès par rôle, l'isolation des candidatures et les décisions recruteur visibles par leur candidat.

Build frontend :

```bash
cd frontend
npm run build
```

Un test d'intégration réel avec Gemini nécessite une clé API valide. Le modèle d'embeddings Ollama doit être installé pour tester l'import complet.

---

## 19. Exemple de workflow

1. Configurer Supabase, Gemini et le modèle d'embeddings Ollama ; démarrer Ollama, le backend et le frontend.
2. Ouvrir <http://localhost:5173>.
3. Créer un compte candidat, ouvrir une offre et envoyer un CV.
4. Se connecter avec un compte recruteur provisionné par un administrateur.
5. Consulter la candidature, le CV et son offre correspondante.
6. Utiliser l'assistant pour examiner les preuves d'un candidat pour cette offre. L'assistant n'identifie ni ne classe un « candidat idéal ».
7. Prendre et enregistrer une décision humaine ; vérifier que le statut apparaît dans le tableau de bord candidat.
8. Modifier ou supprimer une offre et vérifier les effets associés.

Pour régénérer les CV fictifs :

```bash
python scripts/generate_demo_files.py
```

---

## 20. Limites connues

- Les PDF scannés sans couche texte ne sont pas pris en charge (pas d'OCR).
- La pseudonymisation par expressions régulières ne garantit pas une anonymisation complète.
- La détection de critères interdits est volontairement simple et ne remplace pas une évaluation d'équité.
- Gemini peut produire des erreurs, des omissions ou des ambiguïtés ; toute réponse doit être vérifiée.
- L'analyse sémantique dépend de la qualité des embeddings et du découpage.
- Les pages DOCX ne sont pas disponibles ; des références de paragraphe ou de tableau sont utilisées.
- L'API applique l'authentification Supabase et les rôles ; le déploiement doit néanmoins configurer le contrôle réseau, les sauvegardes et la politique de conservation des CV.
- Les fichiers et l'index vectoriel restent stockés par le backend ; un déploiement multi-instance doit configurer un stockage partagé.
- L'import de données préexistantes depuis une autre base n'est pas inclus.
- Aucune conformité juridique ni équité parfaite n'est garantie.
- Le système ne constitue jamais une décision de recrutement.

---

## 21. Améliorations futures

- OCR local pour les PDF scannés.
- Stockage objet partagé pour les CV sur un déploiement multi-instance.
- Migrations versionnées pour l'évolution du schéma PostgreSQL.
- Meilleure pseudonymisation et politique de rétention configurable.
- Journal d'audit plus détaillé des analyses humaines.
- Évaluation quantitative des biais et tests de robustesse.
- Support de plusieurs langues de CV avec modèles adaptés.
- Export documentaire de la matrice de preuves.
- Tests d'intégration automatisés avec Gemini simulé et Ollama en CI locale.

---

## Commandes de démarrage rapide

```bash
# Racine du projet
python -m venv .venv
source .venv/bin/activate
pip install -r backend/requirements.txt
ollama pull embeddinggemma
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env

# Terminal 1
cd backend
uvicorn app.main:app --reload --port 8000

# Terminal 2
cd frontend
npm install
npm run dev
```
