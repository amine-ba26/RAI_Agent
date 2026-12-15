"""Point d'entrée de santé et de configuration observable."""

from __future__ import annotations

from pathlib import Path

from fastapi import APIRouter
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.database import SessionLocal
from app.services.gemini_service import GeminiService
from app.services.llm_service import OllamaService
from app.services.vector_store import get_vector_store

router = APIRouter(prefix="/api", tags=["Santé"])


def _database_status() -> tuple[bool, str]:
    db: Session = SessionLocal()
    try:
        db.execute(text("SELECT 1"))
        return True, "La base de données répond correctement."
    except Exception:  # noqa: BLE001
        return False, "La base de données est inaccessible."
    finally:
        db.close()


@router.get("/health")
async def health() -> dict:
    settings = get_settings()
    db_ok, db_message = _database_status()

    vector_store = get_vector_store()
    heartbeat = vector_store.heartbeat()
    chroma_ok = heartbeat is not None

    gemini = await GeminiService().get_status()
    embeddings = await OllamaService().get_status()

    upload_path = Path(settings.resolved_upload_directory)
    chroma_path = Path(settings.resolved_chroma_directory)
    storage_ok = upload_path.exists() and chroma_path.exists()

    return {
        "backend": {
            "status": "ok",
            "version": settings.app_version,
            "environment": settings.environment,
            "message": "Le backend est opérationnel.",
        },
        "database": {
            "status": "ok" if db_ok else "erreur",
            "type": settings.database_kind,
            "message": db_message,
        },
        "chromadb": {
            "status": "ok" if chroma_ok else "erreur",
            "collection": settings.chroma_collection_name,
            "vectors": vector_store.count(),
            "message": (
                "Le stockage vectoriel persistant est disponible."
                if chroma_ok
                else "Le stockage vectoriel ChromaDB est indisponible."
            ),
        },
        "assistant": gemini,
        "embeddings": embeddings,
        "storage": {
            "status": "ok" if storage_ok else "erreur",
            "message": (
                "Les répertoires locaux de stockage sont disponibles."
                if storage_ok
                else "Un répertoire de stockage local est inaccessible."
            ),
        },
        "models": {
            "chat": settings.gemini_model,
            "embedding": settings.ollama_embed_model,
        },
        "rag": {
            "top_k": settings.rag_top_k,
            "chunk_size": settings.chunk_size,
            "chunk_overlap": settings.chunk_overlap,
        },
        "responsible_ai": {
            "human_validation_required": True,
            "automatic_ranking": False,
            "automatic_scoring": False,
            "automatic_decision": False,
            "message": (
                "Prototype académique. Il n'a pas été certifié pour un usage "
                "de recrutement en production."
            ),
        },
    }
