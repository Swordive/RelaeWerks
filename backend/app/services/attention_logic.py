"""Ranking for the 'needs attention' queue (stdlib only)."""
import datetime as dt
from dataclasses import dataclass

SEVERITY_LABEL = {3: "urgent", 2: "important", 1: "routine"}

ACTIONS = {
    "meeting_failed": "Open the meeting, fix the cause and run processing again.",
    "email_failing": "Check the assignee's email address in the directory, then send the assignment again.",
    "task_overdue": "Ask the assignee for an update, move the deadline or reassign.",
    "task_needs_clarification": "Open the task and confirm who owns it and when it is due.",
    "task_waiting_to_send": "Open the task and send the assignment, or cancel it.",
    "task_unacknowledged": "Remind the assignee, or reassign if they are unavailable.",
    "speakers_unconfirmed": "Open the meeting and match each unidentified speaker to a person.",
    "action_without_owner": "Decide who owns it and create a task, or ignore it if it was not a real action.",
    "decision_needs_review": "Compare the decision with the quoted transcript lines and correct it if it is wrong.",
    "acknowledge_task": "Acknowledge the task (or say what is unclear).",
    "task_due_soon": "Finish the task or tell your manager early if the date will slip.",
}


@dataclass
class Item:
    kind: str
    severity: int
    title: str
    detail: str | None
    since: dt.datetime | None
    meeting_id: str | None = None
    task_id: str | None = None
    decision_id: str | None = None


def overdue_severity(deadline: dt.date, today: dt.date) -> int:
    return 3 if (today - deadline).days > 3 else 2


def clarification_severity(deadline: dt.date | None, today: dt.date) -> int:
    return 3 if deadline is not None and (deadline - today).days <= 3 else 2


def rank(items: list[Item]) -> list[Item]:
    """Most severe first; within a severity the longest-waiting first; undated items last."""
    far = dt.datetime.max.replace(tzinfo=dt.UTC)
    return sorted(items, key=lambda i: (-i.severity, i.since or far))


def counts_by_kind(items: list[Item]) -> dict[str, int]:
    out: dict[str, int] = {}
    for i in items:
        out[i.kind] = out.get(i.kind, 0) + 1
    return out
