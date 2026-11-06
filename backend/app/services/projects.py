"""Projects (SPEC rule B19): a customer's job at one of their sites.

Billed value is the taxable value of the bills to the project's site, less the credit notes issued
against those bills; GST is not the company's income, so it is left out. Progress and status are
worked out on every read (app/domain/projects.py), never stored.
"""

from collections import defaultdict
from decimal import Decimal

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.clock import today_ist
from app.core.errors import BusinessRuleError, ConflictError, NotFoundError
from app.core.tenancy import current_tenant_id
from app.domain import projects as rules
from app.domain.money import ZERO, money
from app.models.enums import PartyType
from app.models.masters import Party, Site
from app.models.projects import Project
from app.models.returns import CreditNote
from app.models.sales import SalesInvoice
from app.schemas.projects import ProjectCounts, ProjectCreate, ProjectOut, ProjectUpdate


def _billed_by_site(db: Session, site_ids: set[int]) -> dict[int, Decimal]:
    if not site_ids:
        return {}
    tenant_id = current_tenant_id(db)
    billed: dict[int, Decimal] = defaultdict(lambda: ZERO)
    for site_id, total in db.execute(
        select(SalesInvoice.site_id, func.sum(SalesInvoice.taxable_value))
        .where(SalesInvoice.tenant_id == tenant_id, SalesInvoice.site_id.in_(site_ids))
        .group_by(SalesInvoice.site_id)
    ):
        billed[site_id] += total
    for site_id, total in db.execute(
        select(SalesInvoice.site_id, func.sum(CreditNote.taxable_value))
        .join(SalesInvoice, SalesInvoice.id == CreditNote.invoice_id)
        .where(CreditNote.tenant_id == tenant_id, SalesInvoice.site_id.in_(site_ids))
        .group_by(SalesInvoice.site_id)
    ):
        billed[site_id] -= total
    return {k: money(v) for k, v in billed.items()}


def _views(db: Session, rows: list[Project]) -> list[ProjectOut]:
    today = today_ist()
    billed = _billed_by_site(db, {r.site_id for r in rows})
    tenant_id = current_tenant_id(db)
    parties = {
        p.id: p.name
        for p in db.execute(
            select(Party).where(
                Party.tenant_id == tenant_id, Party.id.in_({r.party_id for r in rows})
            )
        ).scalars()
    }
    sites = {
        s.id: s.name
        for s in db.execute(
            select(Site).where(Site.tenant_id == tenant_id, Site.id.in_({r.site_id for r in rows}))
        ).scalars()
    }
    out = []
    for r in rows:
        done = billed.get(r.site_id, money(ZERO))
        out.append(
            ProjectOut(
                id=r.id,
                name=r.name,
                party_id=r.party_id,
                party_name=parties.get(r.party_id, ""),
                site_id=r.site_id,
                site_name=sites.get(r.site_id, ""),
                contract_value=r.contract_value,
                billed=done,
                progress_pct=rules.progress_pct(done, r.contract_value),
                start_date=r.start_date,
                end_date=r.end_date,
                on_hold=r.on_hold,
                completed_on=r.completed_on,
                status=rules.project_status(
                    contract=r.contract_value,
                    billed=done,
                    end_date=r.end_date,
                    today=today,
                    on_hold=r.on_hold,
                    completed_on=r.completed_on,
                ),
                notes=r.notes,
            )
        )
    return out


def get(db: Session, project_id: int) -> Project:
    row = db.get(Project, project_id)
    if row is None or row.tenant_id != current_tenant_id(db):
        raise NotFoundError("Project not found")
    return row


def view(db: Session, row: Project) -> ProjectOut:
    return _views(db, [row])[0]


def list_projects(
    db: Session, *, q: str | None = None, status: rules.ProjectStatus | None = None
) -> list[ProjectOut]:
    stmt = select(Project).where(Project.tenant_id == current_tenant_id(db))
    if q:
        stmt = stmt.where(Project.name.ilike(f"%{q.strip()}%"))
    rows = list(db.execute(stmt.order_by(Project.start_date.desc(), Project.id.desc())).scalars())
    views = _views(db, rows)
    return [v for v in views if status is None or v.status is status]


def counts(db: Session) -> ProjectCounts:
    views = list_projects(db)
    by = {s: sum(1 for v in views if v.status is s) for s in rules.ProjectStatus}
    return ProjectCounts(
        in_progress=by[rules.ProjectStatus.IN_PROGRESS],
        at_risk=by[rules.ProjectStatus.AT_RISK],
        completed=by[rules.ProjectStatus.COMPLETED],
        on_hold=by[rules.ProjectStatus.ON_HOLD],
        total=len(views),
    )


def create(db: Session, data: ProjectCreate, *, actor_id: int) -> Project:
    tenant_id = current_tenant_id(db)
    party = db.get(Party, data.party_id)
    if party is None or party.tenant_id != tenant_id:
        raise NotFoundError("Customer not found", field="party_id")
    if party.type is PartyType.SUPPLIER:
        raise BusinessRuleError(
            "A project is for a customer, not a supplier", code="NOT_A_CUSTOMER", field="party_id"
        )
    site = db.get(Site, data.site_id)
    if site is None or site.tenant_id != tenant_id or site.party_id != party.id:
        raise NotFoundError("That site does not belong to this customer", field="site_id")
    if not site.is_active:
        raise BusinessRuleError("That site is switched off", code="SITE_INACTIVE", field="site_id")
    if data.end_date is not None and data.end_date < data.start_date:
        raise BusinessRuleError(
            "The end date cannot be before the start date",
            code="DATES_OUT_OF_ORDER",
            field="end_date",
        )
    if db.execute(
        select(Project.id).where(Project.tenant_id == tenant_id, Project.name == data.name)
    ).first():
        raise ConflictError("A project with this name already exists", code="PROJECT_EXISTS")
    row = Project(
        tenant_id=tenant_id,
        name=data.name,
        party_id=party.id,
        site_id=site.id,
        contract_value=money(data.contract_value),
        start_date=data.start_date,
        end_date=data.end_date,
        notes=(data.notes or "").strip() or None,
        created_by=actor_id,
    )
    db.add(row)
    db.flush()
    return row


def update(db: Session, project_id: int, data: ProjectUpdate, *, actor_id: int) -> Project:
    row = get(db, project_id)
    if data.name is not None and data.name != row.name:
        taken = db.execute(
            select(Project.id).where(
                Project.tenant_id == current_tenant_id(db),
                Project.name == data.name,
                Project.id != row.id,
            )
        ).first()
        if taken:
            raise ConflictError("A project with this name already exists", code="PROJECT_EXISTS")
        row.name = data.name
    if data.contract_value is not None:
        row.contract_value = money(data.contract_value)
    if data.start_date is not None:
        row.start_date = data.start_date
    if data.clear_end_date:
        row.end_date = None
    elif data.end_date is not None:
        row.end_date = data.end_date
    if row.end_date is not None and row.end_date < row.start_date:
        raise BusinessRuleError(
            "The end date cannot be before the start date",
            code="DATES_OUT_OF_ORDER",
            field="end_date",
        )
    if data.on_hold is not None:
        row.on_hold = data.on_hold
    if data.completed is not None:
        row.completed_on = (
            today_ist()
            if data.completed and row.completed_on is None
            else (row.completed_on if data.completed else None)
        )
    if data.notes is not None:
        row.notes = data.notes.strip() or None
    row.updated_by = actor_id
    db.flush()
    return row
