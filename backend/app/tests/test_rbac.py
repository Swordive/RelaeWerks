import uuid

import pytest
from fastapi import HTTPException

from app.dependencies import require
from app.models import Meeting, User
from app.models.enums import Role
from app.permissions import ROLES, Perm, Scope, can
from app.services.errors import ServiceError
from app.services.meeting_service import can_manage
from app.services.user_service import _assert_may_manage


def make_user(role: Role) -> User:
    return User(id=uuid.uuid4(), email=f"{role.value}@x.com", hashed_password="x", role=role)


def test_every_role_is_defined():
    assert set(ROLES) == set(Role)
    assert ROLES[Role.SUPER_ADMIN].permissions == set(Perm)


@pytest.mark.parametrize("role,permission,allowed", [
    (Role.EMPLOYEE, Perm.MEETINGS_CREATE, False),
    (Role.CONTRACTOR, Perm.MINUTES_DOWNLOAD, False),
    (Role.MANAGER, Perm.TASKS_EXPORT, True),
    (Role.TEAM_LEAD, Perm.TASKS_EXPORT, False),
    (Role.HR_MANAGER, Perm.DIRECTORY_MANAGE, True),
    (Role.HR_MANAGER, Perm.MEETINGS_CREATE, False),
    (Role.IT_ADMIN, Perm.INTEGRATIONS_MANAGE, True),
    (Role.IT_ADMIN, Perm.ACCOUNTS_ROLES, False),
    (Role.AUDITOR, Perm.AUDIT_VIEW, True),
])
async def test_require(role, permission, allowed):
    checker = require(permission).dependency
    if allowed:
        assert (await checker(make_user(role))).role == role
    else:
        with pytest.raises(HTTPException) as exc:
            await checker(make_user(role))
        assert exc.value.status_code == 403


def test_auditor_is_read_only():
    writes = {Perm.MEETINGS_CREATE, Perm.MEETINGS_MANAGE_ALL, Perm.MEETINGS_DELETE, Perm.TASKS_MANAGE, Perm.TASKS_MANAGE_ALL,
              Perm.DIRECTORY_MANAGE, Perm.ACCOUNTS_MANAGE, Perm.ORG_SETTINGS, Perm.INTEGRATIONS_MANAGE}
    assert not writes & ROLES[Role.AUDITOR].permissions


def test_only_all_scope_roles_read_everything():
    wide = {r for r, s in ROLES.items() if s.scope == Scope.ALL}
    assert wide == {Role.SUPER_ADMIN, Role.ADMIN, Role.EXECUTIVE, Role.AUDITOR}
    assert all(ROLES[r].privileged for r in wide)


def test_meeting_management_needs_ownership():
    for role, expected in ((Role.MANAGER, True), (Role.COORDINATOR, True), (Role.EMPLOYEE, False), (Role.AUDITOR, False)):
        user = make_user(role)
        assert can_manage(user, Meeting(created_by_user_id=user.id)) is expected
    assert not can_manage(make_user(Role.EXECUTIVE), Meeting(created_by_user_id=uuid.uuid4()))


def test_admin_cannot_touch_privileged_accounts():
    admin = make_user(Role.ADMIN)
    for target, new in ((Role.ADMIN, None), (Role.AUDITOR, None), (Role.EMPLOYEE, Role.EXECUTIVE), (Role.EMPLOYEE, Role.IT_ADMIN)):
        with pytest.raises(ServiceError):
            _assert_may_manage(admin, make_user(target), new)
    _assert_may_manage(admin, make_user(Role.EMPLOYEE), Role.HR_MANAGER)


def test_it_admin_may_disable_but_not_assign_roles():
    it = make_user(Role.IT_ADMIN)
    _assert_may_manage(it, make_user(Role.MANAGER), None)
    with pytest.raises(ServiceError):
        _assert_may_manage(it, make_user(Role.EMPLOYEE), Role.MANAGER)


def test_super_admin_can_manage_admins_but_not_self():
    sa = make_user(Role.SUPER_ADMIN)
    _assert_may_manage(sa, make_user(Role.ADMIN), Role.MANAGER)
    with pytest.raises(ServiceError):
        _assert_may_manage(sa, sa, Role.EMPLOYEE)
