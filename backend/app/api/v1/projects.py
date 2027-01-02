import uuid
from typing import Annotated

from fastapi import APIRouter, Query, Request, status

from app.permissions import Perm
from app.dependencies import CurrentUser, DbSession, Paging, require
from app.schemas.common import Page, make_page
from app.schemas.org import MemberAdd, MemberRead, ProjectCreate, ProjectRead, ProjectUpdate
from app.services import org_service

router = APIRouter(prefix="/projects", tags=["projects"])


def _ip(request: Request) -> str | None:
    return request.client.host if request.client else None


@router.get("", response_model=Page[ProjectRead], dependencies=[require(Perm.DIRECTORY_VIEW)])
async def list_projects(
    db: DbSession,
    paging: Paging,
    q: Annotated[str | None, Query(max_length=100)] = None,
    department_id: uuid.UUID | None = None,
):
    items, total = await org_service.list_projects(db, paging.offset, paging.page_size, q, department_id)
    return make_page(ProjectRead, items, total, paging.page, paging.page_size)


@router.post("", response_model=ProjectRead, status_code=status.HTTP_201_CREATED, dependencies=[require(Perm.DIRECTORY_MANAGE)])
async def create_project(body: ProjectCreate, request: Request, db: DbSession, actor: CurrentUser):
    return await org_service.create_project(db, actor, body, _ip(request))


@router.get("/{project_id}", response_model=ProjectRead, dependencies=[require(Perm.DIRECTORY_VIEW)])
async def get_project(project_id: uuid.UUID, db: DbSession):
    return await org_service.get_project(db, project_id)


@router.put("/{project_id}", response_model=ProjectRead, dependencies=[require(Perm.DIRECTORY_MANAGE)])
async def update_project(
    project_id: uuid.UUID, body: ProjectUpdate, request: Request, db: DbSession, actor: CurrentUser
):
    return await org_service.update_project(db, actor, project_id, body, _ip(request))


@router.delete("/{project_id}", status_code=status.HTTP_204_NO_CONTENT, dependencies=[require(Perm.DIRECTORY_MANAGE)])
async def delete_project(project_id: uuid.UUID, request: Request, db: DbSession, actor: CurrentUser):
    await org_service.delete_project(db, actor, project_id, _ip(request))


@router.get("/{project_id}/members", response_model=list[MemberRead], dependencies=[require(Perm.DIRECTORY_VIEW)])
async def list_members(project_id: uuid.UUID, db: DbSession):
    return await org_service.list_members(db, project_id)


@router.post(
    "/{project_id}/members", response_model=MemberRead, status_code=status.HTTP_201_CREATED, dependencies=[require(Perm.DIRECTORY_MANAGE)]
)
async def add_member(project_id: uuid.UUID, body: MemberAdd, request: Request, db: DbSession, actor: CurrentUser):
    return await org_service.add_member(db, actor, project_id, body, _ip(request))


@router.delete(
    "/{project_id}/members/{employee_id}", status_code=status.HTTP_204_NO_CONTENT, dependencies=[require(Perm.DIRECTORY_MANAGE)]
)
async def remove_member(
    project_id: uuid.UUID, employee_id: uuid.UUID, request: Request, db: DbSession, actor: CurrentUser
):
    await org_service.remove_member(db, actor, project_id, employee_id, _ip(request))
