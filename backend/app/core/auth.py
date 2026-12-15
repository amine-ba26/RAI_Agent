"""Authentication and role resolution through Supabase Auth."""

from __future__ import annotations

from dataclasses import dataclass

import httpx
from fastapi import Depends, Header, HTTPException, status

from app.core.config import get_settings


@dataclass(frozen=True)
class AuthenticatedUser:
    id: str
    email: str | None
    role: str


def get_current_user(authorization: str | None = Header(default=None)) -> AuthenticatedUser:
    settings = get_settings()
    if not settings.supabase_url or not settings.supabase_anon_key:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail={
                "code": "AUTH_NON_CONFIGUREE",
                "message": "L'authentification n'est pas configurée. Vérifiez la configuration serveur.",
            },
        )
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"code": "AUTH_REQUISE", "message": "Connectez-vous pour accéder à cette ressource."},
            headers={"WWW-Authenticate": "Bearer"},
        )

    token = authorization.removeprefix("Bearer ").strip()
    if not token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"code": "JETON_INVALIDE", "message": "Votre session est invalide. Reconnectez-vous."},
            headers={"WWW-Authenticate": "Bearer"},
        )

    try:
        response = httpx.get(
            f"{settings.supabase_url.rstrip('/')}/auth/v1/user",
            headers={"apikey": settings.supabase_anon_key, "Authorization": f"Bearer {token}"},
            timeout=8.0,
        )
    except httpx.HTTPError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail={
                "code": "AUTH_INDISPONIBLE",
                "message": "Le service de connexion est momentanément indisponible.",
            },
        ) from exc

    if response.status_code == status.HTTP_401_UNAUTHORIZED:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"code": "JETON_INVALIDE", "message": "Votre session a expiré. Reconnectez-vous."},
            headers={"WWW-Authenticate": "Bearer"},
        )
    if not response.is_success:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail={
                "code": "AUTH_INDISPONIBLE",
                "message": "Le service de connexion n'a pas pu valider votre session.",
            },
        )

    try:
        payload = response.json()
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail={"code": "AUTH_INDISPONIBLE", "message": "La réponse du service de connexion est invalide."},
        ) from exc

    user_id = payload.get("id") if isinstance(payload, dict) else None
    if not isinstance(user_id, str) or not user_id:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"code": "JETON_INVALIDE", "message": "Votre session est invalide. Reconnectez-vous."},
            headers={"WWW-Authenticate": "Bearer"},
        )

    app_metadata = payload.get("app_metadata")
    role = app_metadata.get("role") if isinstance(app_metadata, dict) else None
    return AuthenticatedUser(
        id=user_id,
        email=payload.get("email") if isinstance(payload.get("email"), str) else None,
        role="recruiter" if role == "recruiter" else "candidate",
    )


def require_recruiter(user: AuthenticatedUser = Depends(get_current_user)) -> AuthenticatedUser:
    if user.role != "recruiter":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={"code": "ROLE_RECRUTEUR_REQUIS", "message": "Cette action est réservée aux recruteurs."},
        )
    return user


def require_candidate(user: AuthenticatedUser = Depends(get_current_user)) -> AuthenticatedUser:
    if user.role != "candidate":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={"code": "ROLE_CANDIDAT_REQUIS", "message": "Cette action est réservée aux candidats."},
        )
    return user
