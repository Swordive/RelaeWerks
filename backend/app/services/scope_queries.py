"""Subqueries for the DEPARTMENT and PROJECT data scopes. Aliased so they never auto-correlate with an outer Employee join."""
import uuid

from sqlalchemy import select
from sqlalchemy.orm import aliased

from app.models import Employee, ProjectMember


def my_departments(employee_id: uuid.UUID):
    me = aliased(Employee)
    return select(me.department_id).where(me.id == employee_id, me.department_id.is_not(None))


def department_members(employee_id: uuid.UUID):
    member = aliased(Employee)
    return select(member.id).where(member.department_id.in_(my_departments(employee_id)))


def my_projects(employee_id: uuid.UUID):
    return select(ProjectMember.project_id).where(ProjectMember.employee_id == employee_id)
