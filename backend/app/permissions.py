"""The one place that says who may do what. Change access here, nowhere else.

A role is two things: a set of permissions (what the person may DO) and a data scope (whose meetings and tasks they may SEE).
Seeing never implies changing: changes need the matching permission and, outside *_all, ownership of the record.
"""
import enum
from dataclasses import dataclass

from app.models.enums import Role


class Perm(enum.StrEnum):
    MEETINGS_CREATE = "meetings.create"          # create, record, host; manage meetings you created or organise
    MEETINGS_MANAGE_ALL = "meetings.manage_all"  # manage and approve minutes for any meeting
    MEETINGS_DELETE = "meetings.delete"
    MINUTES_DOWNLOAD = "minutes.download"
    TASKS_MANAGE = "tasks.manage"                # create, edit, reassign tasks inside your scope
    TASKS_MANAGE_ALL = "tasks.manage_all"
    TASKS_MEETING_VIEW = "tasks.view_meeting"    # see every task of a meeting you can see, not only your own
    TASKS_EXPORT = "tasks.export"                # Jira / Planner
    CALENDAR_SYNC = "calendar.sync"
    ANALYTICS_VIEW = "analytics.view"
    HISTORY_VIEW = "history.view"                # other people's assignment history (inside your scope)
    EMAIL_LOG_VIEW = "email_log.view"
    EMAIL_LOG_ALL = "email_log.view_all"
    DIRECTORY_VIEW = "directory.view"
    DIRECTORY_MANAGE = "directory.manage"        # employees, departments, projects, CSV import
    VOICE_SELF = "voice.self"
    VOICE_MANAGE = "voice.manage"
    ACCOUNTS_MANAGE = "accounts.manage"          # list accounts, enable / disable
    ACCOUNTS_ROLES = "accounts.assign_roles"
    ORG_SETTINGS = "org.settings"
    INTEGRATIONS_MANAGE = "integrations.manage"
    SYSTEM_HEALTH = "system.health"
    AUDIT_VIEW = "audit.view"


class Scope(enum.StrEnum):
    OWN = "OWN"                # meetings you attend (or created), tasks assigned to you (or by you)
    TEAM = "TEAM"              # OWN + your direct reports
    PROJECT = "PROJECT"        # TEAM + projects you are a member of
    DEPARTMENT = "DEPARTMENT"  # TEAM + your whole department
    ALL = "ALL"


@dataclass(frozen=True)
class RoleSpec:
    label: str
    description: str
    scope: Scope
    permissions: frozenset[Perm]
    privileged: bool = False  # only a Super Administrator may grant it or change an account that holds it


P = Perm
_BASIC = {P.MINUTES_DOWNLOAD, P.VOICE_SELF}
_LEAD = _BASIC | {P.MEETINGS_CREATE, P.TASKS_MANAGE, P.TASKS_MEETING_VIEW, P.ANALYTICS_VIEW, P.HISTORY_VIEW, P.DIRECTORY_VIEW}
_MANAGER = _LEAD | {P.TASKS_EXPORT, P.CALENDAR_SYNC, P.EMAIL_LOG_VIEW}


def _spec(label, description, scope, permissions, privileged=False) -> RoleSpec:
    return RoleSpec(label, description, scope, frozenset(permissions), privileged)


ROLES: dict[Role, RoleSpec] = {
    Role.SUPER_ADMIN: _spec("Super Administrator", "Everything, including granting privileged roles and permanent erasure.",
                            Scope.ALL, set(Perm), True),
    Role.ADMIN: _spec("Administrator", "Runs the workspace. Cannot change privileged accounts.", Scope.ALL, set(Perm), True),
    Role.EXECUTIVE: _spec("Executive", "Reads company-wide work and analytics. Manages only their own meetings and tasks.",
                          Scope.ALL, _MANAGER - {P.TASKS_EXPORT, P.CALENDAR_SYNC}, True),
    Role.AUDITOR: _spec("Auditor / Compliance", "Read-only: company-wide records, audit log and e-mail log.", Scope.ALL,
                        {P.MINUTES_DOWNLOAD, P.TASKS_MEETING_VIEW, P.ANALYTICS_VIEW, P.HISTORY_VIEW, P.DIRECTORY_VIEW,
                         P.EMAIL_LOG_VIEW, P.EMAIL_LOG_ALL, P.AUDIT_VIEW}, True),
    Role.IT_ADMIN: _spec("IT Administrator", "Integrations, system health and account on/off. No access to others' meetings.",
                         Scope.OWN, _BASIC | {P.DIRECTORY_VIEW, P.ACCOUNTS_MANAGE, P.INTEGRATIONS_MANAGE, P.SYSTEM_HEALTH}, True),
    Role.HR_MANAGER: _spec("HR Manager", "Employees, departments, projects and voice profiles. No access to others' meetings.",
                           Scope.OWN, _BASIC | {P.DIRECTORY_VIEW, P.DIRECTORY_MANAGE, P.VOICE_MANAGE}),
    Role.DEPARTMENT_HEAD: _spec("Department Head", "Sees and steers the work of their whole department.",
                                Scope.DEPARTMENT, _MANAGER),
    Role.PROJECT_MANAGER: _spec("Project Manager", "Sees and steers the work of projects they belong to.", Scope.PROJECT, _MANAGER),
    Role.MANAGER: _spec("Manager", "Their meetings and their direct reports' work.", Scope.TEAM, _MANAGER),
    Role.TEAM_LEAD: _spec("Team Lead", "Like a manager, without external exports, calendar sync or the e-mail log.",
                          Scope.TEAM, _LEAD),
    Role.COORDINATOR: _spec("Meeting Coordinator", "Runs meetings and minutes for others (secretary, assistant, scrum master).",
                            Scope.OWN, _BASIC | {P.MEETINGS_CREATE, P.TASKS_MANAGE, P.TASKS_MEETING_VIEW, P.CALENDAR_SYNC,
                                                 P.DIRECTORY_VIEW}),
    Role.EMPLOYEE: _spec("Employee", "Meetings they attend and tasks assigned to them.", Scope.OWN, _BASIC),
    Role.CONTRACTOR: _spec("Contractor / Intern", "As Employee, without minutes download or a stored voice profile.",
                           Scope.OWN, set()),
}


def can(user, permission: Perm) -> bool:
    return permission in ROLES[user.role].permissions


def scope_of(user) -> Scope:
    return ROLES[user.role].scope


def permissions_of(role: Role) -> list[str]:
    return sorted(p.value for p in ROLES[role].permissions)


def roles_with(permission: Perm) -> list[Role]:
    return [role for role, spec in ROLES.items() if permission in spec.permissions]
