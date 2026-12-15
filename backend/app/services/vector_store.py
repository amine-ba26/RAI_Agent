"""Stockage vectoriel persistant ChromaDB et isolation stricte par métadonnées."""

from __future__ import annotations

import threading
from functools import lru_cache
from typing import Any

import chromadb
from chromadb.config import Settings as ChromaSettings

from app.core.config import get_settings


class VectorStoreError(Exception):
    """Erreur du stockage vectoriel."""


class VectorStore:
    def __init__(self) -> None:
        settings = get_settings()
        self.settings = settings
        self._lock = threading.Lock()
        self._client = chromadb.PersistentClient(
            path=settings.resolved_chroma_directory,
            settings=ChromaSettings(anonymized_telemetry=False, allow_reset=False),
        )
        self._collection = self._client.get_or_create_collection(
            name=settings.chroma_collection_name,
            metadata={"hnsw:space": "cosine"},
        )

    @property
    def collection(self):  # noqa: ANN201
        return self._collection

    def heartbeat(self) -> int | None:
        try:
            return self._client.heartbeat()
        except Exception:  # noqa: BLE001
            return None

    def count(self) -> int:
        try:
            return int(self._collection.count())
        except Exception:  # noqa: BLE001
            return 0

    def add_chunks(
        self,
        *,
        ids: list[str],
        embeddings: list[list[float]],
        documents: list[str],
        metadatas: list[dict[str, Any]],
    ) -> None:
        if not ids:
            return
        safe_metadatas = [self._sanitize_metadata(metadata) for metadata in metadatas]
        try:
            with self._lock:
                self._collection.upsert(
                    ids=ids,
                    embeddings=embeddings,
                    documents=documents,
                    metadatas=safe_metadatas,
                )
        except Exception as exc:  # noqa: BLE001
            raise VectorStoreError("Impossible d'enregistrer les fragments dans ChromaDB.") from exc

    def search(
        self,
        *,
        query_embedding: list[float],
        job_id: str,
        candidate_id: str,
        top_k: int = 5,
        document_id: str | None = None,
    ) -> list[dict[str, Any]]:
        filters: list[dict[str, Any]] = [
            {"job_id": job_id},
            {"candidate_id": candidate_id},
        ]
        if document_id:
            filters.append({"document_id": document_id})
        where: dict[str, Any] = {"$and": filters} if len(filters) > 1 else filters[0]

        try:
            result = self._collection.query(
                query_embeddings=[query_embedding],
                n_results=max(1, top_k),
                where=where,
                include=["documents", "metadatas", "distances"],
            )
        except Exception as exc:  # noqa: BLE001
            raise VectorStoreError("La recherche sémantique a échoué dans ChromaDB.") from exc

        documents = (result.get("documents") or [[]])[0]
        metadatas = (result.get("metadatas") or [[]])[0]
        distances = (result.get("distances") or [[]])[0]

        matches: list[dict[str, Any]] = []
        for text, metadata, distance in zip(documents, metadatas, distances, strict=False):
            metadata = metadata or {}
            page = metadata.get("page_number")
            matches.append(
                {
                    "text": text or "",
                    "metadata": metadata,
                    "distance": float(distance) if distance is not None else None,
                    "page_number": int(page) if isinstance(page, int) and page > 0 else None,
                    "source_filename": metadata.get("source_filename", "document"),
                    "document_id": metadata.get("document_id"),
                    "section_label": metadata.get("section_label") or None,
                    "chunk_id": metadata.get("chunk_id", ""),
                }
            )
        return matches

    def delete_document(self, document_id: str) -> None:
        try:
            with self._lock:
                self._collection.delete(where={"document_id": document_id})
        except Exception as exc:  # noqa: BLE001
            raise VectorStoreError("Impossible de supprimer les vecteurs du document.") from exc

    def delete_candidate(self, candidate_id: str) -> None:
        try:
            with self._lock:
                self._collection.delete(where={"candidate_id": candidate_id})
        except Exception as exc:  # noqa: BLE001
            raise VectorStoreError("Impossible de supprimer les vecteurs de la candidature.") from exc

    def delete_job(self, job_id: str) -> None:
        try:
            with self._lock:
                self._collection.delete(where={"job_id": job_id})
        except Exception as exc:  # noqa: BLE001
            raise VectorStoreError("Impossible de supprimer les vecteurs de l'offre.") from exc

    def document_chunk_count(self, document_id: str) -> int:
        try:
            result = self._collection.get(where={"document_id": document_id}, include=[])
            return len(result.get("ids", []))
        except Exception:  # noqa: BLE001
            return 0

    @staticmethod
    def _sanitize_metadata(metadata: dict[str, Any]) -> dict[str, Any]:
        cleaned: dict[str, Any] = {}
        for key, value in metadata.items():
            if value is None:
                continue
            if isinstance(value, (str, int, float, bool)):
                cleaned[key] = value
            else:
                cleaned[key] = str(value)
        return cleaned


@lru_cache
def get_vector_store() -> VectorStore:
    return VectorStore()
