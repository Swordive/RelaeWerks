import datetime as dt
from types import SimpleNamespace as Row

from app.services.follow_through import follow_through

NOW = dt.datetime(2026, 6, 30, 12, tzinfo=dt.UTC)


def test_on_time_acceptance_and_comparison():
    made = NOW - dt.timedelta(days=5)
    rows = [
        Row(status="COMPLETED", created_at=made, deadline_date=dt.date(2026, 6, 28),
            acknowledged_at=made + dt.timedelta(hours=4), completed_at=made + dt.timedelta(days=1)),
        Row(status="NEEDS_CLARIFICATION", created_at=made, deadline_date=dt.date(2026, 6, 27),
            acknowledged_at=None, completed_at=None),
    ]
    out = follow_through(rows, NOW, 30)
    assert out["current"]["on_time_pct"] == 50
    assert out["current"]["accept_hours"] == 4.0
    assert out["current"]["unclear_pct"] == 50
    assert out["previous"]["on_time_pct"] is None
    assert out["weeks"][-1] == {"ending": NOW.date(), "created": 2, "finished": 1}
