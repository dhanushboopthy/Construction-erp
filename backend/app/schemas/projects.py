"""Projects (SPEC rule B19). Owner and accountant only: contract value and progress are never sent
to counter staff."""

from datetime import date
from decimal import Decimal
from typing import Annotated

from pydantic import Field

from app.domain.projects import ProjectStatus
from app.schemas.common import Schema

Amount = Annotated[Decimal, Field(ge=0, max_digits=14, decimal_places=2)]


class ProjectCreate(Schema):
    name: str = Field(min_length=1, max_length=150)
    party_id: int
    site_id: int
    contract_value: Amount
    start_date: date
    end_date: date | None = None
    notes: str | None = Field(default=None, max_length=1000)


class ProjectUpdate(Schema):
    """Everything but the customer and site, which a project keeps for life."""

    name: str | None = Field(default=None, min_length=1, max_length=150)
    contract_value: Amount | None = None
    start_date: date | None = None
    end_date: date | None = None
    clear_end_date: bool = False
    on_hold: bool | None = None
    completed: bool | None = Field(
        default=None, description="True marks it completed today; false reopens it"
    )
    notes: str | None = Field(default=None, max_length=1000)


class ProjectOut(Schema):
    id: int
    name: str
    party_id: int
    party_name: str
    site_id: int
    site_name: str
    contract_value: Decimal
    billed: Decimal
    progress_pct: Decimal
    start_date: date
    end_date: date | None
    on_hold: bool
    completed_on: date | None
    status: ProjectStatus
    notes: str | None


class ProjectCounts(Schema):
    in_progress: int
    at_risk: int
    completed: int
    on_hold: int
    total: int
