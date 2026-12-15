"""Couche SQLAlchemy vers PostgreSQL Supabase."""

from collections.abc import Generator

from sqlalchemy import create_engine, text
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from app.core.config import get_settings

settings = get_settings()

engine = create_engine(
    settings.resolved_database_url,
    pool_pre_ping=True,
    future=True,
)

SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False, expire_on_commit=False)


class Base(DeclarativeBase):
    """Classe de base de tous les modèles SQLAlchemy."""


def get_db() -> Generator[Session, None, None]:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def init_db() -> None:
    """Crée les tables et empêche l'accès direct via Supabase Data API."""
    from app import models  # noqa: F401  (import des modèles pour le mapping)

    Base.metadata.create_all(bind=engine)
    with engine.begin() as connection:
        for table in Base.metadata.sorted_tables:
            quoted_table = engine.dialect.identifier_preparer.quote(table.name)
            connection.execute(text(f"ALTER TABLE {quoted_table} ENABLE ROW LEVEL SECURITY"))
            connection.execute(text(f"REVOKE ALL ON TABLE {quoted_table} FROM PUBLIC"))
            for role in ("anon", "authenticated"):
                role_exists = connection.scalar(
                    text("SELECT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = :role)"),
                    {"role": role},
                )
                if role_exists:
                    quoted_role = engine.dialect.identifier_preparer.quote(role)
                    connection.execute(
                        text(f"REVOKE ALL ON TABLE {quoted_table} FROM {quoted_role}")
                    )
