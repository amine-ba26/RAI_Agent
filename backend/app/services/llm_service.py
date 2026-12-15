"""Ollama availability checks for the local embedding model."""

from __future__ import annotations

from typing import Any

import httpx

from app.core.config import get_settings


class OllamaError(Exception):
    """Error produced by the local embedding service."""

    def __init__(self, message: str, status_code: int = 503) -> None:
        super().__init__(message)
        self.message = message
        self.status_code = status_code


class OllamaService:
    """Provides health information for document embeddings; chat uses Gemini."""

    def __init__(self) -> None:
        self.settings = get_settings()

    async def get_status(self) -> dict[str, Any]:
        try:
            async with httpx.AsyncClient(
                base_url=self.settings.ollama_base_url.rstrip("/"),
                timeout=self.settings.ollama_timeout_seconds,
            ) as client:
                response = await client.get("/api/tags")
                response.raise_for_status()
                payload = response.json()
        except (httpx.HTTPError, ValueError):
            return {
                "available": False,
                "ready": False,
                "embedding_model": self.settings.ollama_embed_model,
                "embedding_model_available": False,
                "message": "Le service d'indexation documentaire est momentanément indisponible.",
            }

        model_names = [
            model.get("name", "")
            for model in payload.get("models", [])
            if isinstance(model, dict)
        ]
        configured = self.settings.ollama_embed_model
        available = configured in model_names or configured.split(":")[0] in {
            name.split(":")[0] for name in model_names
        }
        return {
            "available": True,
            "ready": available,
            "embedding_model": configured,
            "embedding_model_available": available,
            "message": (
                "Le service d'indexation documentaire est disponible."
                if available
                else "Le modèle d'indexation documentaire configuré n'est pas installé."
            ),
        }
