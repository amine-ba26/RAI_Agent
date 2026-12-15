"""Génération d'embeddings locaux via Ollama (aucun fournisseur externe)."""

from __future__ import annotations

from typing import Any

import httpx

from app.core.config import get_settings
from app.services.llm_service import OllamaError


class EmbeddingService:
    def __init__(self) -> None:
        self.settings = get_settings()

    @property
    def base_url(self) -> str:
        return self.settings.ollama_base_url.rstrip("/")

    def _client(self) -> httpx.AsyncClient:
        return httpx.AsyncClient(
            base_url=self.base_url,
            timeout=self.settings.ollama_timeout_seconds,
        )

    async def embed_texts(self, texts: list[str]) -> list[list[float]]:
        """Calcule les embeddings d'une liste de textes, par lots si possible."""
        if not texts:
            return []

        payload = {"model": self.settings.ollama_embed_model, "input": texts}
        try:
            async with self._client() as client:
                response = await client.post("/api/embed", json=payload)
                if response.status_code == 404:
                    return await self._embed_legacy(texts)
                if response.status_code >= 400:
                    raise OllamaError(
                        "Le modèle d'embedding local n'a pas pu être exécuté. "
                        f"Vérifiez que '{self.settings.ollama_embed_model}' est installé et que "
                        "le serveur Ollama autorise les embeddings.",
                        status_code=503,
                    )
                data = response.json()
        except OllamaError:
            raise
        except (httpx.HTTPError, ValueError) as exc:
            raise OllamaError(
                "Le service d'embedding local Ollama est indisponible. "
                "Le document n'a pas pu être indexé.",
                status_code=503,
            ) from exc

        embeddings: list[Any] = data.get("embeddings") or []
        if len(embeddings) != len(texts) or not all(isinstance(item, list) for item in embeddings):
            raise OllamaError("Réponse d'embedding invalide renvoyée par Ollama.", status_code=502)
        return [[float(value) for value in item] for item in embeddings]

    async def _embed_legacy(self, texts: list[str]) -> list[list[float]]:
        """Compatibilité avec l'ancien point d'entrée /api/embeddings."""
        vectors: list[list[float]] = []
        try:
            async with self._client() as client:
                for text in texts:
                    response = await client.post(
                        "/api/embeddings",
                        json={"model": self.settings.ollama_embed_model, "prompt": text},
                    )
                    if response.status_code >= 400:
                        raise OllamaError(
                            "Le modèle d'embedding local n'a pas pu être exécuté. "
                            "Vérifiez que le serveur Ollama autorise les embeddings.",
                            status_code=503,
                        )
                    data = response.json()
                    vector = data.get("embedding")
                    if not isinstance(vector, list) or not vector:
                        raise OllamaError("Réponse d'embedding invalide renvoyée par Ollama.", status_code=502)
                    vectors.append([float(value) for value in vector])
        except OllamaError:
            raise
        except (httpx.HTTPError, ValueError) as exc:
            raise OllamaError(
                "Le service d'embedding local Ollama est indisponible.",
                status_code=503,
            ) from exc
        return vectors

    async def embed_query(self, text: str) -> list[float]:
        vectors = await self.embed_texts([text])
        if not vectors:
            raise OllamaError("Impossible de calculer l'embedding de la question.", status_code=502)
        return vectors[0]
