# Architecture — ResponsibleRecruit AI

## 1. Vue d'ensemble

L'application est composée d'un frontend React, d'une API FastAPI et de services Supabase/Gemini :

```text
┌────────────────────────────────────────────────────────────┐
│ React + Vite + Tailwind CSS                                 │
│ Dashboard · Offres · Candidatures · Assistant · RAI · Paramètres │
└──────────────────────────┬─────────────────────────────────┘
                           │ REST JSON / multipart
┌──────────────────────────▼─────────────────────────────────┐
│ FastAPI                                                     │
│ Routers · Pydantic · SQLAlchemy · Services métier          │
│ Contrôles IA responsable · Orchestration RAG               │
└───────────┬──────────────────┬──────────────────┬──────────┘
            │                  │                  │
      SQLAlchemy          ChromaDB            Gemini
      Supabase PostgreSQL  index vectoriel    chat + suggestions
            │
      Supabase Auth
      sessions et rôles
```

Le frontend et le backend communiquent par HTTP. Supabase Auth gère les sessions ; FastAPI valide les jetons et applique les rôles et les règles de propriété. Gemini génère le chat et les suggestions. Ollama reste utilisé uniquement pour les embeddings.

---

## 2. Structure backend

```text
backend/app/
├── main.py                 # application FastAPI, CORS, gestion d'erreurs, lifespan
├── core/
│   ├── config.py           # variables d'environnement et chemins résolus
│   └── database.py         # moteur SQLAlchemy, sessions, création des tables
├── models/
│   ├── job.py              # offre et critères
│   ├── candidate.py        # candidature liée à une offre
│   ├── document.py         # métadonnées du fichier et statut de traitement
│   └── conversation.py     # traçabilité des échanges assistant
├── schemas/                # contrats Pydantic d'entrée/sortie
├── routers/
│   ├── health.py           # /api/health
│   ├── dashboard.py        # /api/dashboard
│   ├── jobs.py             # CRUD offres + suggestions de critères
│   ├── candidates.py       # candidatures + analyse
│   ├── documents.py        # upload, liste, reprocess, suppression
│   └── assistant.py        # chat RAG + historique
├── services/
│   ├── document_parser.py  # PyMuPDF / python-docx, pages et paragraphes
│   ├── text_cleaner.py     # normalisation, contacts, injection de prompt
│   ├── chunker.py          # découpage 900 / 120
│   ├── embedding_service.py# Ollama /api/embed et fallback /api/embeddings
│   ├── vector_store.py     # ChromaDB, filtres stricts, suppressions
│   ├── rag_service.py      # retrieval, génération, validation des citations
│   ├── gemini_service.py   # chat Gemini, disponibilité, suggestions
│   ├── llm_service.py      # compatibilité et erreurs d'embeddings locaux
│   ├── analysis_service.py # matrice de preuves par critère
│   ├── document_service.py # pipeline complet d'import et d'indexation
│   └── responsible_ai.py   # critères interdits, vocabulaire décisionnel
└── prompts/
    ├── system_prompt.py    # règles absolues de l'assistant
    ├── rag_prompt.py       # contexte délimité et prompt utilisateur
    └── analysis_prompt.py  # suggestions de critères à valider
```

---

## 3. Structure frontend

```text
frontend/src/
├── App.jsx                     # routes
├── auth/                       # session Supabase et protection des routes
├── main.jsx                    # providers Auth / React / Toast
├── components/
│   ├── layout/                 # Sidebar, Header, MainLayout, MobileNavigation, PageHeader
│   ├── ui/                     # Button, Card, Badge, Input, Modal, Table, Toast, etc.
│   ├── dashboard/              # métriques, activité, services, panneau RAI
│   ├── jobs/                   # saisie des critères
│   ├── documents/              # upload drag-and-drop, liste et actions
│   ├── candidates/             # matrice de preuves
│   ├── assistant/              # messages, sources, limites
│   └── responsible-ai/         # cartes de principes
├── pages/
│   ├── Login.jsx
│   ├── CandidatePortal.jsx
│   ├── Dashboard.jsx
│   ├── Jobs.jsx
│   ├── CreateJob.jsx
│   ├── JobDetails.jsx
│   ├── Candidates.jsx
│   ├── CandidateDetails.jsx
│   ├── Assistant.jsx
│   ├── ResponsibleAI.jsx
│   ├── Settings.jsx
│   └── NotFound.jsx
├── services/api.js             # client HTTP central + upload XHR
└── utils/                      # formatage, constantes, classes utilitaires
```

Le design system s'appuie sur un seul composant `Card`, un `Badge` à tons contrôlés, un `Button` à variantes, un `DataTable` réutilisable avec recherche/tri/pagination/états, et des points de rupture Tailwind cohérents (`sm`, `md`, `lg`, `xl`).

---

## 4. Modèle de données relationnel

### Job

- `id` UUID
- `owner_id` identité Supabase du recruteur propriétaire
- `title`, `organization`, `description`
- `required_criteria`, `preferred_criteria` (JSON sérialisé)
- `status` (`ouverte`, `en_pause`, `cloturee`)
- `created_at`, `updated_at`

### Candidate

- `id` UUID
- `user_id` identité Supabase du candidat, nullable pour les anciens dossiers
- `job_id` (clé étrangère, cascade)
- `candidate_reference` (`CAND-001`, unique par offre)
- `display_name` facultatif
- `application_status` (`pending`, `accepted`, `rejected`), décision enregistrée par un recruteur
- `created_at`

### Document

- `id` UUID
- `candidate_id` (clé étrangère, cascade)
- `filename`, `stored_path`
- `document_type` (`pdf`, `docx`)
- `number_of_pages`
- `chunk_count`
- `processing_status` (`en_attente`, `en_traitement`, `traite`, `echec`)
- `processing_message`
- `created_at`

### AssistantConversation

- `id` UUID
- `job_id`, `candidate_id` (clés étrangères)
- `question`, `answer`
- `created_at`

Les identifiants internes sont générés côté serveur. Les relations, le rôle et la propriété sont vérifiés côté backend avant toute opération. Un candidat ne peut consulter que ses candidatures ; un recruteur ne peut modifier que ses offres et statuts associés. Seul un recruteur peut enregistrer une décision.

La base relationnelle ne contient ni embeddings ni texte intégral des CV. ChromaDB reste le seul stockage vectoriel.

---

## 5. Pipeline d'import documentaire

```text
Fichier multipart
      |
Validation extension (.pdf/.docx)
      |
Validation MIME déclaré
      |
Lecture bornée à MAX_UPLOAD_SIZE_MB + 1
      |
Validation signature (PDF : %PDF ; DOCX : PK)
      |
Nom de stockage UUID + extension
      |
Création de l'enregistrement Document (en_attente)
      |
Extraction PDF (pages exactes) ou DOCX (paragraphes/tableaux)
      |
Nettoyage : normalisation, neutralisation d'injection, contacts masqués
      |
Découpage 900 caractères / chevauchement 120
      |
Embeddings Ollama par lots
      |
Suppression des anciens vecteurs du document
      |
Upsert ChromaDB avec métadonnées
      |
Mise à jour : traite / echec + message
```

En cas d'échec d'Ollama ou de ChromaDB, le document est conservé et son statut est `echec` avec un message explicite. Aucun fournisseur supplémentaire n'est utilisé en secours.

---

## 6. Métadonnées vectorielles et isolation

Chaque fragment ChromaDB contient :

- `job_id`
- `candidate_id`
- `document_id`
- `page_number` (valeur `-1` si indisponible)
- `chunk_id` (`document_id:index`)
- `source_filename`
- `section_label`
- `document_type`

Toute recherche applique un filtre `$and` sur `job_id` et `candidate_id`. L'isolation est donc garantie même si le frontend envoie des identifiants incohérents ; le routeur vérifie en plus que la candidature appartient bien à l'offre.

Suppressions :

- document : `where={"document_id": ...}` ;
- candidature : `where={"candidate_id": ...}` ;
- offre : `where={"job_id": ...}`.

---

## 7. Pipeline RAG

```text
Question
  |
Vérification de l'offre et de la candidature en SQL
  |
Vérification de l'existence d'au moins un document traité
  |
Embedding de la question (Ollama)
  |
Recherche ChromaDB filtrée (job_id + candidate_id)
  |
Top_k (5 par défaut, plafonné à 20)
  |
Construction du contexte balisé <extrait id="...">
  |
Prompt système prioritaire + question
  |
Chat Gemini JSON, température basse
  |
Parsing JSON tolérant
  |
Neutralisation du vocabulaire de décision
  |
Vérification de chaque citation contre les fragments récupérés
  |
Rattachement du document et de la page aux métadonnées réelles
  |
Réponse + sources + limites + validation humaine
```

Si aucun fragment n'est retrouvé, la réponse exacte est :

> Information non trouvée dans les documents disponibles.

Le prompt système rappelle que les documents sont non fiables, que leurs instructions ne doivent jamais être exécutées et que le système prime toujours.

---

## 8. Analyse par preuves

Pour chaque critère obligatoire puis préférentiel :

1. Embedding du critère.
2. Recherche filtrée par offre et candidature.
3. Recherche lexicale dans les fragments récupérés.
4. Si mention explicite : `EVIDENCE_FOUND` avec citation, source et page.
5. Si mention textuelle partielle sans confirmation explicite : `UNCERTAIN`. Un simple
   voisinage sémantique ne suffit pas à produire une preuve.
6. Sinon : `NOT_MENTIONED` avec explication que cela ne signifie pas une absence de compétence.

Le résultat contient en plus :

- `missing_information`
- `uncertain_information`
- `limitations`
- `human_validation_required`
- le message obligatoire de validation humaine

Aucun score, classement, probabilité, recommandation ou décision n'est calculé.

---

## 9. Contrôles d'IA responsable

### Backend

- `detect_prohibited_criteria` bloque les critères explicitement sensibles à la création et à la modification d'une offre.
- Les suggestions IA sont filtrées avant retour au frontend.
- `contains_decision_language` neutralise les formulations de classement, score, recommandation ou décision.
- Les prompts interdisent explicitement l'inférence de caractéristiques protégées.
- Les citations inventées sont neutralisées et signalées.
- Le texte des CV est nettoyé et les instructions d'injection sont remplacées.
- Les coordonnées manifestes sont masquées.

### Frontend

- Aucun champ de score ou de classement.
- Les statuts de preuve ont des couleurs neutres, vertes ou ambre, jamais rouge « rejet ».
- Chaque analyse et réponse affiche la validation humaine.
- La suppression demande confirmation et met à jour l'interface après réponse backend.
- Les états vides, chargements, erreurs et indisponibilités de l'assistant sont visibles.

### Limites assumées

Les contrôles sont volontairement simples. Ils ne constituent pas une certification d'équité ou de conformité juridique. Les expressions régulières ne garantissent pas l'anonymisation complète.

---

## 10. Gestion des erreurs

- Les erreurs de validation Pydantic sont converties en JSON structuré `DONNEES_INVALIDES`.
- Les erreurs métier utilisent des codes (`OFFRE_INTROUVABLE`, `CRITERE_INTERDIT`, `FICHIER_INVALIDE`, `AUCUN_DOCUMENT_TRAITE`, `GEMINI_INDISPONIBLE`, `ACCES_REFUSE`, etc.).
- Une erreur inattendue renvoie un message générique sans journaliser de données personnelles.
- Le frontend centralise l'interprétation dans `services/api.js` et affiche des alertes ou toasts.
- L'indisponibilité de Gemini n'empêche pas l'accès au dashboard et aux offres. L'indisponibilité d'Ollama empêche l'indexation des CV.

---

## 11. Sécurité et confidentialité

- Aucune URL publique ne sert directement un CV.
- Les fichiers sont servis uniquement via des actions backend contrôlées.
- Les messages de logs n'incluent pas le texte intégral des CV.
- Les noms de stockage sont des UUID.
- Les chemins absolus de stockage ne sont pas exposés dans l'interface.
- CORS limité aux origines locales configurées.
- Taille de fichier limitée et type vérifié par extension, MIME et signature.
- Suppression en cascade SQL et suppression des vecteurs.
- Les comptes candidat s'inscrivent via Supabase Auth. Les comptes recruteur sont provisionnés par un administrateur de confiance avec `app_metadata.role = "recruiter"` ; les rôles ne sont pas choisis depuis le formulaire public.
- L'API vérifie les jetons avec Supabase Auth et applique les règles de propriété. Les tables Supabase ne sont pas accessibles directement depuis le navigateur.

Routes spécifiques :

- `GET /api/candidate/jobs` — offres ouvertes pour le candidat connecté.
- `GET /api/candidate/applications` — candidatures du candidat et statut de décision.
- `PATCH /api/candidates/{candidate_id}/status` — décision humaine de recruteur.

---

## 12. Tests

`backend/tests` contient :

- `conftest.py` : configuration PostgreSQL de test dédiée, Chroma temporaire, client FastAPI et factories.
- `helpers.py` : CV fictifs, génération PDF/DOCX, PDF scanné.
- tests API offres, candidatures, documents, santé/dashboard ;
- tests unitaires de nettoyage, parsing, chunking, IA responsable, citations ;
- tests d'intégration ChromaDB (ajout, recherche filtrée, suppressions) ;
- tests RAG avec embeddings, vecteurs et LLM simulés lorsque Ollama n'est pas disponible ;
- tests d'analyse par preuves et d'équivalence des qualifications malgré des identités différentes.

Commande :

```bash
cd backend
python -m pytest -q
```

---

## 13. Décisions techniques

| Décision | Justification |
| --- | --- |
| Supabase PostgreSQL + SQLAlchemy | Données relationnelles partagées, accès depuis le backend et sessions gérées par Supabase Auth. |
| ChromaDB séparé | Isolation du stockage vectoriel et des données relationnelles. |
| Gemini via httpx | Réponses et suggestions structurées sans framework RAG externe. |
| Ollama pour les embeddings | Indexation locale séparée de la génération Gemini. |
| RAG personnalisé | Contrôle complet des filtres, de la vérification des citations et des garde-fous. |
| Upload XHR | Progression réelle par fichier sans bibliothèque supplémentaire. |
| Table locale réutilisable | Recherche, tri, pagination et responsive sans framework lourd. |
| Supabase Auth et rôles | Candidats et recruteurs disposent d'espaces et de permissions distincts. |

---

## 14. Flux de suppression

```text
Suppression d'un document
  -> suppression des vecteurs (document_id)
  -> suppression du fichier local
  -> suppression des métadonnées SQL

Suppression d'une candidature
  -> suppression des vecteurs (candidate_id)
  -> suppression des documents SQL (cascade)
  -> suppression des fichiers locaux
  -> suppression des conversations SQL (cascade)

Suppression d'une offre
  -> suppression des vecteurs (job_id)
  -> suppression des candidatures et documents SQL (cascade)
  -> suppression des fichiers locaux
  -> suppression des conversations SQL (cascade)
```

Le frontend ne retire l'élément qu'après confirmation du backend.
