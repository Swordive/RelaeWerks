"""Walks through every meeting-room feature against a throwaway database, with a stand-in for the LiveKit server."""
import base64
import hashlib
import json
import time

import jwt

from app.config import get_settings
from app.models.enums import Role
from app.services import room_features, room_service

from .helpers import login_headers, make_employee, make_user


class FakeLiveKit:
    async def create_room(self, *a, **k):
        return {}

    async def delete_room(self, *a):
        return None

    async def list_participants(self, *a):
        return []

    async def remove_participant(self, *a):
        return None

    async def mute_audio(self, *a):
        return 1

    async def send_data(self, *a, **k):
        return None

    async def start_track_egress(self, *a):
        return "EG_1"

    async def stop_egress(self, *a):
        return None


async def test_every_meeting_feature(client, sessions, mailer, queued_jobs, monkeypatch, tmp_path):
    settings = get_settings()
    monkeypatch.setattr(settings, "rooms_enabled", True)
    monkeypatch.setattr(settings, "room_recordings_dir", str(tmp_path))
    for module in (room_service, room_features):
        if hasattr(module, "livekit_client"):
            monkeypatch.setattr(module, "livekit_client", lambda *_: FakeLiveKit())

    boss = await make_employee(sessions, "E1", "Anita Rao", "anita@example.com")
    staff = await make_employee(sessions, "E2", "Rahul Verma", "rahul@example.com")
    await make_user(sessions, boss.email, Role.ADMIN, boss)
    await make_user(sessions, staff.email, Role.EMPLOYEE, staff)
    host = await login_headers(client, boss.email)
    member = await login_headers(client, staff.email)
    failed = []

    async def check(name, method, path, headers=None, want=(200, 201), **kw):
        r = await client.request(method, "/api/v1" + path, headers=headers, **kw)
        ok = r.status_code in want
        print(f"{'PASS' if ok else 'FAIL'}  {name}" + ("" if ok else f"  -> {r.status_code} {r.text[:200]}"))
        if not ok:
            failed.append(name)
        return r

    async def webhook(name, **payload):
        body = json.dumps(payload).encode()
        token = jwt.encode({"iss": settings.livekit_api_key, "exp": int(time.time()) + 60,
                            "sha256": base64.b64encode(hashlib.sha256(body).digest()).decode()},
                           settings.livekit_api_secret, algorithm="HS256")
        return await check(name, "POST", "/integrations/livekit/webhook", {"Authorization": token}, content=body)

    r = await check("instant meeting", "POST", "/meetings/instant", host,
                    json={"participant_employee_ids": [str(staff.id)], "accept_recording_notice": True})
    assert r.status_code == 201, r.text
    meeting = r.json()["meeting_id"]
    me = r.json()["join"]["identity"]
    room_name = r.json()["join"]["room_name"]
    base = f"/meetings/{meeting}/room"
    notice = {"accept_recording_notice": True}

    r = await check("member joins", "POST", base + "/join", member, json=notice)
    them = r.json().get("identity", "")
    for who in (me, them):
        await webhook("presence update", event="participant_joined", room={"name": room_name}, participant={"identity": who})
    r = await check("room state", "GET", base, host)
    if r.json().get("present_count") != 2:
        failed.append("presence not counted")
    # Shaped like LiveKit's real message: an audio track has no "type" field.
    r = await webhook("microphone published", event="track_published", room={"name": room_name},
                      participant={"identity": me}, track={"sid": "TR_1", "source": "MICROPHONE"})
    if r.json().get("outcome") != "recording":
        failed.append("microphone is not recorded")

    await check("lock", "POST", base + "/lock", host, json={"locked": True})
    await check("unlock", "POST", base + "/lock", host, json={"locked": False})
    await check("waiting room on", "PUT", base + "/waiting-room", host, json={"mode": "GUESTS"})
    invite = (await check("guest link", "POST", base + "/invites", host)).json()
    r = await check("guest asks to join", "POST", "/public/rooms/join", want=(200, 202),
                    json={"token": invite.get("token", ""), "display_name": "Guest", **notice})
    guest = r.json().get("identity", "")
    await check("waiting list", "GET", base + "/waiting", host)
    await check("admit guest", "POST", f"{base}/waiting/{guest}/admit", host)
    await check("mute one", "POST", f"{base}/participants/{them}/mute", host)
    await check("mute all", "POST", base + "/mute-all", host)
    await check("make co-host", "PUT", f"{base}/participants/{them}/role", host, json={"role": "COHOST"})
    await check("make participant", "PUT", f"{base}/participants/{them}/role", host, json={"role": "PARTICIPANT"})
    await check("send chat", "POST", base + "/chat", member, json={"text": "hello"})
    await check("private chat", "POST", base + "/chat", host, json={"text": "hi", "to_identity": them})
    await check("read chat", "GET", base + "/chat", member)
    await check("export chat", "GET", base + "/chat/export", host)
    await check("captions on", "PUT", base + "/captions", host, json={"enabled": True})
    r = await check("open breakouts", "POST", base + "/breakouts", host, json={"count": 2, "assign": "AUTO"})
    await check("list breakouts", "GET", base + "/breakouts", host)
    mine = (await check("my breakout", "GET", base + "/breakouts/mine", member)).json().get("breakout_id")
    if mine:
        await check("join breakout", "POST", f"{base}/breakouts/{mine}/join", member)
    await check("close breakouts", "POST", base + "/breakouts/close", host, json={"countdown_seconds": 0})
    await check("attendance", "GET", base + "/attendance", host)
    await check("attendance CSV", "GET", base + "/attendance?format=csv", host)
    await check("calendar file", "GET", f"/meetings/{meeting}/calendar.ics", host)
    await check("carry-over", "GET", f"/meetings/{meeting}/carry-over", host)
    await check("rooms health", "GET", "/admin/rooms/health", host)
    await check("member cannot end meeting", "POST", base + "/end", member, want=(403,))
    await check("remove guest", "POST", f"{base}/participants/{guest}/remove", host)
    await check("end meeting", "POST", base + "/end", host)
    assert not failed, f"broken: {failed}"
