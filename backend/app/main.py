"""Point d'entrée de l'API FastAPI ResponsibleRecruit AI."""

from __future__ import annotations

from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.core.config import get_settings
from app.core.database import init_db
from app.routers import admin, assistant, candidates, dashboard, documents, health, jobs, profiles

settings = get_settings()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    settings.ensure_directories()
    init_db()
    yield


app = FastAPI(
    title="ResponsibleRecruit AI",
    description=(
        "Assistant de recrutement responsable fondé sur la RAG et Gemini. "
        "Outil d'assistance documentaire : aucune décision de recrutement automatisée."
    ),
    version=settings.app_version,
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=False,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["*"],
)


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(_request: Request, exc: RequestValidationError) -> JSONResponse:
    return JSONResponse(
        status_code=422,
        content={
            "detail": {
                "code": "DONNEES_INVALIDES",
                "message": "Les données transmises sont invalides. Vérifiez les champs du formulaire.",
                "errors": exc.errors(),
            }
        },
    )


@app.exception_handler(Exception)
async def unexpected_exception_handler(_request: Request, exc: Exception) -> JSONResponse:
    return JSONResponse(
        status_code=500,
        content={
            "detail": {
                "code": "ERREUR_INTERNE",
                "message": "Une erreur interne est survenue. Aucune donnée personnelle n'a été journalisée.",
            }
        },
    )


app.include_router(health.router)
app.include_router(dashboard.router)
app.include_router(jobs.router)
app.include_router(jobs.candidate_router)
app.include_router(candidates.router)
app.include_router(candidates.candidate_router)
app.include_router(documents.router)
app.include_router(assistant.router)
app.include_router(profiles.candidate_router)
app.include_router(profiles.recruiter_router)
app.include_router(profiles.notification_router)
app.include_router(admin.router)


@app.get("/", tags=["Racine"])
def root() -> dict:
    return {
        "application": settings.app_name,
        "version": settings.app_version,
        "documentation": "/docs",
        "api": "/api/health",
        "message": (
            "Assistant documentaire de recrutement responsable. "
            "Aucune décision de recrutement automatisée."
        ),
    }
