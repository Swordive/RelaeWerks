import datetime as dt

from sqlalchemy import select, update

from app.models import RefreshToken
from app.models.enums import Role

from .helpers import PASSWORD, make_employee, make_user


async def test_sign_in_lasts_seven_idle_days_then_needs_login(client, sessions):
    person = await make_employee(sessions, "E1", "Anita Rao", "anita@example.com")
    await make_user(sessions, person.email, Role.ADMIN, person)
    login = await client.post("/api/v1/auth/login", json={"email": person.email, "password": PASSWORD})
    token = login.json()["refresh_token"]
    async with sessions() as db:
        expires = (await db.execute(select(RefreshToken.expires_at))).scalar_one()
    left = expires - dt.datetime.now(dt.timezone.utc)
    assert dt.timedelta(days=6, hours=23) < left <= dt.timedelta(days=7)
    async with sessions() as db:
        await db.execute(update(RefreshToken).values(expires_at=dt.datetime.now(dt.timezone.utc) - dt.timedelta(seconds=1)))
        await db.commit()
    r = await client.post("/api/v1/auth/refresh", json={"refresh_token": token})
    assert r.status_code == 401, r.text
