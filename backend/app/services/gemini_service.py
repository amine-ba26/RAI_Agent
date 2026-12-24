"""Client for Gemini's generateContent API."""

from __future__ import annotations

import json
from typing import Any

import httpx

from app.core.config import get_settings


class GeminiError(Exception):
    """A user-safe error returned by the Gemini provider."""

    def __init__(self, message: str, status_code: int = 503) -> None:
        super().__init__(message)
        self.message = message
        self.status_code = status_code


class GeminiService:
    API_BASE_URL = "https://generativelanguage.googleapis.com/v1beta/models"

    def __init__(self) -> None:
        self.settings = get_settings()

    def _client(self) -> httpx.AsyncClient:
        return httpx.AsyncClient(timeout=self.settings.gemini_timeout_seconds)

    async def get_status(self) -> dict[str, Any]:
        if not self.settings.gemini_api_key:
            return {
                "available": False,
                "ready": False,
                "model": self.settings.gemini_model,
                "message": "L’assistant nécessite une clé Gemini dans la configuration du serveur.",
            }
        response: httpx.Response | None = None
        try:
            async with self._client() as client:
                response = await client.get(
                    f"{self.API_BASE_URL}/{self.settings.gemini_model}",
                    headers={"x-goog-api-key": self.settings.gemini_api_key},
                )
            available = response.is_success
        except httpx.HTTPError:
            available = False
            response = None
        if response is not None and response.status_code in {400, 401, 403}:
            message = "La clé Gemini ou l'accès au modèle n'est pas valide. Vérifiez GEMINI_API_KEY et l'accès au modèle."
        elif response is not None and response.status_code == 429:
            message = "La limite ou le quota Gemini est atteint. Vérifiez la configuration de facturation et réessayez."
        else:
            message = (
                "Le modèle Gemini est disponible."
                if available
                else "Le modèle Gemini est temporairement indisponible."
            )
        return {
            "available": available,
            "ready": available,
            "model": self.settings.gemini_model,
            "message": message,
        }

    async def chat(
        self,
        messages: list[dict[str, str]],
        *,
        json_mode: bool = True,
        temperature: float | None = None,
    ) -> str:
        api_key = self.settings.gemini_api_key
        if not api_key:
            raise GeminiError(
                "L’assistant n’est pas configuré. Ajoutez GEMINI_API_KEY au fichier backend/.env."
            )

        system_parts: list[str] = []
        contents: list[dict[str, Any]] = []
        for message in messages:
            text = message.get("content", "").strip()
            if not text:
                continue
            role = message.get("role")
            if role == "system":
                system_parts.append(text)
                continue
            if role not in {"user", "assistant"}:
                raise GeminiError("Le format de conversation transmis à l’assistant est invalide.", 400)
            gemini_role = "model" if role == "assistant" else "user"
            if contents and contents[-1]["role"] == gemini_role:
                contents[-1]["parts"][0]["text"] += f"\n\n{text}"
            else:
                contents.append({"role": gemini_role, "parts": [{"text": text}]})

        if not contents:
            raise GeminiError("La conversation ne contient aucun message exploitable.", 400)

        generation_config: dict[str, Any] = {
            "temperature": (
                self.settings.gemini_temperature if temperature is None else temperature
            )
        }
        if json_mode:
            generation_config["responseMimeType"] = "application/json"

        body: dict[str, Any] = {
            "contents": contents,
            "generationConfig": generation_config,
        }
        if system_parts:
            body["systemInstruction"] = {"parts": [{"text": "\n\n".join(system_parts)}]}

        try:
            async with self._client() as client:
                response = await client.post(
                    f"{self.API_BASE_URL}/{self.settings.gemini_model}:generateContent",
                    headers={"x-goog-api-key": api_key},
                    json=body,
                )
                if response.status_code >= 400:
                    if response.status_code in {400, 401, 403}:
                        message = (
                            "Gemini a refusé la requête. La clé GEMINI_API_KEY est invalide ou "
                            "n'a pas accès au modèle configuré."
                        )
                    elif response.status_code == 429:
                        message = "Le quota Gemini est atteint. Vérifiez la facturation du projet puis réessayez."
                    elif response.status_code == 404:
                        message = "Le modèle Gemini configuré est introuvable ou indisponible pour cette clé."
                    else:
                        message = (
                            "Gemini n’a pas pu générer de réponse. Vérifiez l’accès au modèle "
                            f"et réessayez (HTTP {response.status_code})."
                        )
                    raise GeminiError(
                        message,
                        status_code=503,
                    )
                payload = response.json()
        except GeminiError:
            raise
        except (httpx.HTTPError, ValueError) as exc:
            raise GeminiError(
                "L’assistant est temporairement indisponible. Réessayez dans quelques instants."
            ) from exc

        candidates = payload.get("candidates") or []
        parts = (
            candidates[0].get("content", {}).get("parts", [])
            if candidates and isinstance(candidates[0], dict)
            else []
        )
        content = "\n".join(
            part["text"].strip()
            for part in parts
            if isinstance(part, dict) and isinstance(part.get("text"), str) and part["text"].strip()
        )
        if not content:
            raise GeminiError("Gemini a renvoyé une réponse vide.", status_code=502)
        return content

    async def suggest_criteria(
        self,
        title: str,
        organization: str,
        description: str,
    ) -> dict[str, Any]:
        from app.prompts.analysis_prompt import CRITERIA_SUGGESTION_PROMPT

        content = await self.chat(
            [
                {"role": "system", "content": CRITERIA_SUGGESTION_PROMPT},
                {
                    "role": "user",
                    "content": (
                        f"Intitulé du poste : {title}\n"
                        f"Organisation : {organization or 'non précisée'}\n"
                        f"Description : {description or 'non précisée'}"
                    ),
                },
            ],
            json_mode=True,
            temperature=0.2,
        )
        try:
            parsed = json.loads(content)
        except json.JSONDecodeError as exc:
            raise GeminiError("Gemini a renvoyé un format de critères invalide.", 502) from exc
        if not isinstance(parsed, dict):
            raise GeminiError("Gemini a renvoyé un format de critères invalide.", 502)

        def _list(value: Any) -> list[str]:
            if not isinstance(value, list):
                return []
            return [str(item).strip() for item in value if str(item).strip()][:12]

        return {
            "required_criteria": _list(parsed.get("required_criteria")),
            "preferred_criteria": _list(parsed.get("preferred_criteria")),
        }
