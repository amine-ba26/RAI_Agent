"""Configuration centralisée de l'application ResponsibleRecruit AI."""

from functools import lru_cache
from pathlib import Path

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

PROJECT_ROOT = Path(__file__).resolve().parents[3]


def _resolve_path(value: str) -> str:
    path = Path(value)
    if not path.is_absolute():
        path = PROJECT_ROOT / path
    return str(path.resolve())


class Settings(BaseSettings):
    """Paramètres applicatifs chargés depuis l'environnement."""

    app_name: str = "ResponsibleRecruit AI"
    app_version: str = "1.0.0"
    environment: str = "development"

    database_url: str = Field(min_length=1)
    supabase_url: str = ""
    supabase_anon_key: str = ""
    supabase_service_role_key: str = ""

    ollama_base_url: str = "http://localhost:11434"
    ollama_embed_model: str = "embeddinggemma"
    ollama_timeout_seconds: float = 120.0
    gemini_api_key: str = ""
    gemini_model: str = "gemini-3.5-flash-lite"
    gemini_timeout_seconds: float = 120.0
    gemini_temperature: float = 0.1

    chroma_persist_directory: str = "./data/chroma"
    chroma_collection_name: str = "recruitment_documents"

    upload_directory: str = "./data/uploads"
    max_upload_size_mb: int = 10

    rag_top_k: int = 5
    rag_max_top_k: int = 20
    chunk_size: int = 900
    chunk_overlap: int = 120

    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"

    model_config = SettingsConfigDict(
        env_file=str(PROJECT_ROOT / "backend" / ".env"),
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    @field_validator("database_url")
    @classmethod
    def validate_database_url(cls, value: str) -> str:
        if not value.startswith(("postgresql://", "postgresql+psycopg://")):
            raise ValueError("DATABASE_URL doit pointer vers PostgreSQL Supabase via psycopg.")
        return value

    @property
    def cors_origins_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]

    @property
    def max_upload_size_bytes(self) -> int:
        return self.max_upload_size_mb * 1024 * 1024

    @property
    def resolved_database_url(self) -> str:
        return self.database_url

    @property
    def resolved_upload_directory(self) -> str:
        return _resolve_path(self.upload_directory)

    @property
    def resolved_chroma_directory(self) -> str:
        return _resolve_path(self.chroma_persist_directory)

    @property
    def database_kind(self) -> str:
        return "PostgreSQL Supabase"

    def ensure_directories(self) -> None:
        """Crée les répertoires locaux nécessaires au stockage."""
        Path(self.resolved_upload_directory).mkdir(parents=True, exist_ok=True)
        Path(self.resolved_chroma_directory).mkdir(parents=True, exist_ok=True)


@lru_cache
def get_settings() -> Settings:
    settings = Settings()
    settings.ensure_directories()
    return settings
