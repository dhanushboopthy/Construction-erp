"""Projects (SPEC rule B19). Owner and accountant only: contract value and progress are money the
counter never sees, so counter staff get a 403 on every route."""

from fastapi import APIRouter, status

from app.api.deps import DbSession, OwnerOrAccountant
from app.domain.projects import ProjectStatus
from app.schemas.projects import ProjectCounts, ProjectCreate, ProjectOut, ProjectUpdate
from app.services import projects as service

router = APIRouter(prefix="/projects", tags=["projects"])


@router.get("", response_model=list[ProjectOut])
def list_projects(
    principal: OwnerOrAccountant,
    db: DbSession,
    q: str | None = None,
    status: ProjectStatus | None = None,
) -> list[ProjectOut]:
    """Projects, newest first, with billed value, progress and the worked-out status."""
    return service.list_projects(db, q=q, status=status)


@router.get("/counts", response_model=ProjectCounts)
def project_counts(principal: OwnerOrAccountant, db: DbSession) -> ProjectCounts:
    """How many projects are in each status, for the dashboard cards."""
    return service.counts(db)


@router.post("", response_model=ProjectOut, status_code=status.HTTP_201_CREATED)
def create_project(body: ProjectCreate, principal: OwnerOrAccountant, db: DbSession) -> ProjectOut:
    row = service.create(db, body, actor_id=principal.user_id)
    return service.view(db, row)


@router.get("/{project_id}", response_model=ProjectOut)
def get_project(project_id: int, principal: OwnerOrAccountant, db: DbSession) -> ProjectOut:
    return service.view(db, service.get(db, project_id))


@router.patch("/{project_id}", response_model=ProjectOut)
def update_project(
    project_id: int, body: ProjectUpdate, principal: OwnerOrAccountant, db: DbSession
) -> ProjectOut:
    row = service.update(db, project_id, body, actor_id=principal.user_id)
    return service.view(db, row)
