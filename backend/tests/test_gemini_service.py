from types import SimpleNamespace

import pytest

from app.services.gemini_service import GeminiError, GeminiService


class FakeResponse:
    status_code = 200

    def json(self):
        return {
            "candidates": [
                {"content": {"parts": [{"text": '{"answer":"Preuve disponible.","sources":[]}'}]}}
            ]
        }


class FakeClient:
    def __init__(self, response=None):
        self.response = response or FakeResponse()
        self.request = None

    async def __aenter__(self):
        return self

    async def __aexit__(self, *_args):
        return None

    async def post(self, url, **kwargs):
        self.request = (url, kwargs)
        return self.response


@pytest.mark.asyncio
async def test_gemini_chat_maps_system_and_assistant_messages(monkeypatch):
    service = GeminiService()
    service.settings = SimpleNamespace(
        gemini_api_key="test-key",
        gemini_model="gemini-2.5-flash",
        gemini_temperature=0.1,
        gemini_timeout_seconds=10,
    )
    client = FakeClient()
    monkeypatch.setattr(service, "_client", lambda: client)

    answer = await service.chat(
        [
            {"role": "system", "content": "Respecter les règles."},
            {"role": "user", "content": "Question"},
            {"role": "assistant", "content": "Réponse précédente"},
            {"role": "user", "content": "Suite"},
        ]
    )

    url, request = client.request
    assert answer == '{"answer":"Preuve disponible.","sources":[]}'
    assert url.endswith("/gemini-2.5-flash:generateContent")
    assert request["headers"]["x-goog-api-key"] == "test-key"
    assert request["json"]["systemInstruction"]["parts"][0]["text"] == "Respecter les règles."
    assert request["json"]["contents"] == [
        {"role": "user", "parts": [{"text": "Question"}]},
        {"role": "model", "parts": [{"text": "Réponse précédente"}]},
        {"role": "user", "parts": [{"text": "Suite"}]},
    ]
    assert request["json"]["generationConfig"]["responseMimeType"] == "application/json"


@pytest.mark.asyncio
async def test_gemini_chat_fails_explicitly_without_api_key():
    service = GeminiService()
    service.settings = SimpleNamespace(gemini_api_key="", gemini_model="gemini-2.5-flash")

    with pytest.raises(GeminiError, match="GEMINI_API_KEY"):
        await service.chat([{"role": "user", "content": "Question"}])


@pytest.mark.asyncio
async def test_gemini_chat_rejects_empty_model_responses(monkeypatch):
    service = GeminiService()
    service.settings = SimpleNamespace(
        gemini_api_key="test-key",
        gemini_model="gemini-2.5-flash",
        gemini_temperature=0.1,
        gemini_timeout_seconds=10,
    )
    client = FakeClient(FakeResponse())
    client.response.json = lambda: {"candidates": [{"content": {"parts": []}}]}
    monkeypatch.setattr(service, "_client", lambda: client)

    with pytest.raises(GeminiError, match="réponse vide"):
        await service.chat([{"role": "user", "content": "Question"}])


@pytest.mark.asyncio
async def test_gemini_chat_explains_invalid_api_key(monkeypatch):
    service = GeminiService()
    service.settings = SimpleNamespace(
        gemini_api_key="invalid-key",
        gemini_model="gemini-2.5-flash",
        gemini_temperature=0.1,
        gemini_timeout_seconds=10,
    )
    response = FakeResponse()
    response.status_code = 400
    response.json = lambda: {"error": {"message": "API key not valid"}}
    monkeypatch.setattr(service, "_client", lambda: FakeClient(response))

    with pytest.raises(GeminiError, match="GEMINI_API_KEY"):
        await service.chat([{"role": "user", "content": "Question pertinente"}])
