from logging.config import fileConfig

from sqlalchemy import engine_from_config
from sqlalchemy import pool

from alembic import context

# Import de la configuration et des modèles de l'application
from app.core.config import settings
from app.models import Base

# Alembic Config
config = context.config

# Injection dynamique de l'URL de base de données depuis Pydantic / .env
config.set_main_option("sqlalchemy.url", settings.DATABASE_URL)

# Interprétation du fichier de configuration pour le logging
# L'argument encoding="utf-8" évite les erreurs de décodage sous Windows
if config.config_file_name is not None:
    try:
        fileConfig(config.config_file_name, disable_existing_loggers=False, encoding="utf-8")
    except TypeError:
        # Compatibilité si une version plus ancienne de Python est utilisée
        fileConfig(config.config_file_name, disable_existing_loggers=False)

# Métadonnées des modèles pour la génération automatique (autogenerate)
target_metadata = Base.metadata


def run_migrations_offline() -> None:
    """Mode Hors-Ligne (génère le SQL sans se connecter à la DB)."""
    url = config.get_main_option("sqlalchemy.url")
    context.configure(
        url=url,
        target_metadata=target_metadata,
        literal_binds=True,
        dialect_opts={"paramstyle": "named"},
    )

    with context.begin_transaction():
        context.run_migrations()


def run_migrations_online() -> None:
    """Mode En Ligne (s'exécute directement sur la base de données)."""
    # Récupère la section principale et s'assure que l'URL modifiée dynamiquement est utilisée
    configuration = config.get_section(config.config_ini_section, {})
    configuration["sqlalchemy.url"] = settings.DATABASE_URL

    connectable = engine_from_config(
        configuration,
        prefix="sqlalchemy.",
        poolclass=pool.NullPool,
    )

    with connectable.connect() as connection:
        context.configure(
            connection=connection, 
            target_metadata=target_metadata
        )

        with context.begin_transaction():
            context.run_migrations()


if context.is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()