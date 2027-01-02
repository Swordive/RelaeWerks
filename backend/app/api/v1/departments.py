import uuid
from typing import Annotated

from fastapi import APIRouter, Query, Request, status

from app.permissions import Perm
from app.dependencies import CurrentUser, DbSession, Paging, require
from app.schemas.common import Page, make_page
from app.schemas.org import DepartmentCreate, DepartmentRead, DepartmentUpdate
from app.org_catalogue import CATALOGUE, catalogue
from app.services import org_service
from app.services.errors import ServiceError

router = APIRouter(prefix="/departments", tags=["departments"])


def _ip(request: Request) -> str | None:
    return request.client.host if request.client else None


@router.get("", response_model=Page[DepartmentRead], dependencies=[require(Perm.DIRECTORY_VIEW)])
async def list_departments(db: DbSession, paging: Paging, q: Annotated[str | None, Query(max_length=100)] = None):
    items, total = await org_service.list_departments(db, paging.offset, paging.page_size, q)
    return make_page(DepartmentRead, items, total, paging.page, paging.page_size)


@router.post("", response_model=DepartmentRead, status_code=status.HTTP_201_CREATED, dependencies=[require(Perm.DIRECTORY_MANAGE)])
async def create_department(body: DepartmentCreate, request: Request, db: DbSession, actor: CurrentUser):
    return await org_service.create_department(db, actor, body, _ip(request))


@router.get("/catalogue", dependencies=[require(Perm.DIRECTORY_VIEW)])
async def department_catalogue():
    """Standard departments, roles and sub-roles with the usual access level for each title."""
    return catalogue()


@router.post("/standard", dependencies=[require(Perm.DIRECTORY_MANAGE)])
async def add_standard_departments(request: Request, db: DbSession, actor: CurrentUser):
    """Create whichever standard departments do not exist yet. Existing (and deleted) names are left alone."""
    created = []
    for name in CATALOGUE:
        try:
            await org_service.create_department(db, actor, DepartmentCreate(name=name), _ip(request))
            created.append(name)
        except ServiceError as exc:
            if exc.status_code != 409:
                raise
    return {"created": created}


@router.get("/{department_id}", response_model=DepartmentRead, dependencies=[require(Perm.DIRECTORY_VIEW)])
async def get_department(department_id: uuid.UUID, db: DbSession):
    return await org_service.get_department(db, department_id)


@router.put("/{department_id}", response_model=DepartmentRead, dependencies=[require(Perm.DIRECTORY_MANAGE)])
async def update_department(
    department_id: uuid.UUID, body: DepartmentUpdate, request: Request, db: DbSession, actor: CurrentUser
):
    return await org_service.update_department(db, actor, department_id, body, _ip(request))


@router.delete("/{department_id}", status_code=status.HTTP_204_NO_CONTENT, dependencies=[require(Perm.DIRECTORY_MANAGE)])
async def delete_department(department_id: uuid.UUID, request: Request, db: DbSession, actor: CurrentUser):
    await org_service.delete_department(db, actor, department_id, _ip(request))
