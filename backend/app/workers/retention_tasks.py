"""Deletes recordings older than the organisation's data_retention_days. Does nothing when no limit is set."""
import asyncio
from datetime import datetime, timedelta, timezone

from sqlalchemy import select

from app.models import AudioFile, OrganisationSettings
from app.utils.storage import get_storage
from app.workers.celery_app import celery_app
from app.workers.db import worker_sessionmaker


async def _purge() -> int:
    async with worker_sessionmaker() as sessions, sessions() as db:
        days = (await db.execute(select(OrganisationSettings.data_retention_days).limit(1))).scalar_one_or_none()
        if not days:
            return 0
        cutoff = datetime.now(timezone.utc) - timedelta(days=days)
        rows = (await db.execute(select(AudioFile).where(AudioFile.created_at < cutoff))).scalars().all()
        storage = get_storage()
        for audio in rows:
            for key in (audio.storage_key, audio.processed_storage_key):
                if key:
                    storage.delete(key)
            await db.delete(audio)
            await db.commit()
        return len(rows)


@celery_app.task(name="retention.purge_audio")
def purge_audio() -> int:
    return asyncio.run(_purge())
