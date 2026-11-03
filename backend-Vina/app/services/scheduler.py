"""Balayage périodique des alertes, indépendant de la disponibilité du fournisseur IA."""
import asyncio
import logging
from contextlib import asynccontextmanager, suppress
from starlette.concurrency import run_in_threadpool
from app.core.config import settings
from app.services.alerts import scan_all

logger = logging.getLogger(__name__)


async def alert_loop():
    while True:
        try:
            await run_in_threadpool(scan_all)
        except Exception:
            # Éviter de journaliser une URL de connexion ou le détail de données SQL.
            logger.error("Balayage des alertes impossible ; vérifier les migrations et la connexion DB.")
        await asyncio.sleep(settings.AI_ALERT_SCAN_SECONDS)


@asynccontextmanager
async def lifespan(app):
    task = asyncio.create_task(alert_loop())
    try:
        yield
    finally:
        task.cancel()
        with suppress(asyncio.CancelledError):
            await task
