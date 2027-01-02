from sqlalchemy import select

from app.models import Notification, Task
from app.models.enums import Role, TaskStatus

from .helpers import login_headers, make_employee, make_user


async def test_mention_notifies_only_people_who_can_see_the_task(client, sessions):
    boss = await make_employee(sessions, "E1", "Anita Rao", "anita@example.com")
    worker = await make_employee(sessions, "E2", "Rahul Verma", "rahul@example.com")
    outsider = await make_employee(sessions, "E3", "Vikram Shah", "vikram@example.com")
    admin = await make_user(sessions, boss.email, Role.ADMIN, boss)
    await make_user(sessions, worker.email, Role.EMPLOYEE, worker)
    await make_user(sessions, outsider.email, Role.EMPLOYEE, outsider)
    async with sessions() as db:
        task = Task(title="Send report", status=TaskStatus.IN_PROGRESS, assignee_id=worker.id)
        db.add(task)
        await db.commit()
    headers = await login_headers(client, worker.email)
    r = await client.post(f"/api/v1/tasks/{task.id}/updates", headers=headers, json={"note": "@anita and @vikram please check"})
    assert r.status_code == 200, r.text
    async with sessions() as db:
        notified = (await db.execute(select(Notification.user_id))).scalars().all()
    assert notified == [admin.id]
