"""Do meetings turn into finished work? Pure calculations over meeting tasks, no database access."""
import datetime as dt
import math
from statistics import median


def _period(rows, start: dt.datetime, end: dt.datetime) -> dict:
    # Deadlines that passed inside the period (today's are not judged yet).
    due = [r for r in rows if r.deadline_date and start.date() <= r.deadline_date < end.date()]
    on_time = sum(1 for r in due if r.completed_at and r.completed_at.date() <= r.deadline_date)
    waits = [(r.acknowledged_at - r.created_at).total_seconds() / 3600
             for r in rows if r.acknowledged_at and start <= r.acknowledged_at < end]
    created = [r for r in rows if start <= r.created_at < end]
    unclear = sum(1 for r in created if r.status == "NEEDS_CLARIFICATION")
    return {
        "due": len(due), "on_time": on_time,
        "on_time_pct": round(on_time * 100 / len(due)) if due else None,
        "accept_hours": round(median(waits), 1) if waits else None,
        "created": len(created), "unclear": unclear,
        "unclear_pct": round(unclear * 100 / len(created)) if created else None,
    }


def follow_through(rows, now: dt.datetime, days: int) -> dict:
    span = dt.timedelta(days=days)
    weeks = []
    for back in range(min(13, math.ceil(days / 7)) - 1, -1, -1):
        end = now - dt.timedelta(weeks=back)
        start = end - dt.timedelta(weeks=1)
        weeks.append({
            "ending": end.date(),
            "created": sum(1 for r in rows if start < r.created_at <= end),
            "finished": sum(1 for r in rows if r.completed_at and start < r.completed_at <= end),
        })
    return {"current": _period(rows, now - span, now), "previous": _period(rows, now - 2 * span, now - span),
            "weeks": weeks}
