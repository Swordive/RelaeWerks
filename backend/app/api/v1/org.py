"""Where the signed-in person sits in the company: who they report to, who reports to them, department and projects."""
from fastapi import APIRouter
from sqlalchemy import select

from app.dependencies import CurrentUser, DbSession
from app.models import Department, Employee, Project, ProjectMember, User
from app.models.enums import EmployeeStatus
from app.permissions import ROLES, Perm, Scope, can, scope_of

router = APIRouter(prefix="/org", tags=["org"])


@router.get("/me")
async def my_place(user: CurrentUser, db: DbSession):
    """Names, titles and work e-mail only. `company` is filled for company-wide readers and directory managers."""
    people = (await db.execute(select(Employee).where(
        Employee.deleted_at.is_(None), Employee.status == EmployeeStatus.ACTIVE).order_by(Employee.full_name))).scalars().all()
    departments = dict((await db.execute(select(Department.id, Department.name).where(Department.deleted_at.is_(None)))).all())
    by_id = {p.id: p for p in people}

    accounts = {row.employee_id: row for row in (await db.execute(select(User.employee_id, User.avatar, User.role).where(
        User.employee_id.is_not(None), User.deleted_at.is_(None)))).all()}

    def card(p):
        account = accounts.get(p.id)
        return {"avatar": account.avatar if account else None, "access": ROLES[account.role].label if account else None,
                "id": str(p.id), "name": p.full_name, "title": p.designation, "email": p.email,
                "department": departments.get(p.department_id), "manager_id": str(p.manager_id) if p.manager_id else None}

    me = by_id.get(user.employee_id)
    out = {"me": None, "chain": [], "below": [], "peers": [], "department": [], "projects": [], "company": []}
    if can(user, Perm.DIRECTORY_MANAGE) or scope_of(user) == Scope.ALL:
        out["company"] = [card(p) for p in people]
    if me is None:
        return out
    out["me"] = card(me)

    seen, boss = {me.id}, by_id.get(me.manager_id)
    while boss is not None and boss.id not in seen:  # `seen` guards against a reporting loop
        seen.add(boss.id)
        out["chain"].append(card(boss))
        boss = by_id.get(boss.manager_id)

    seen, frontier = {me.id}, {me.id}
    while frontier:
        level = [p for p in people if p.manager_id in frontier and p.id not in seen]
        frontier = {p.id for p in level}
        seen |= frontier
        out["below"] += [card(p) for p in level]

    out["peers"] = [card(p) for p in people if me.manager_id and p.manager_id == me.manager_id and p.id != me.id]
    out["department"] = [card(p) for p in people if me.department_id and p.department_id == me.department_id and p.id != me.id]

    mine = (await db.execute(select(Project.id, Project.name, ProjectMember.role_in_project)
                             .join(ProjectMember, ProjectMember.project_id == Project.id)
                             .where(ProjectMember.employee_id == me.id, Project.deleted_at.is_(None)))).all()
    for project_id, name, role in mine:
        ids = (await db.execute(select(ProjectMember.employee_id).where(ProjectMember.project_id == project_id))).scalars().all()
        out["projects"].append({"name": name, "my_role": role, "members": [card(by_id[i]) for i in ids if i in by_id and i != me.id]})
    return out
