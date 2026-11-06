from datetime import date
from typing import Annotated

from fastapi import APIRouter, Header, Query, Response, status

from app.api.deps import CurrentPrincipal, DbSession, OwnerOnly, OwnerOrCounter
from app.core.errors import NotFoundError
from app.domain.ledger import PaymentStatus
from app.models.enums import Role
from app.schemas.common import Page
from app.schemas.returns import CreditNoteOut
from app.schemas.sales import (
    InvoiceCancel,
    InvoiceCreate,
    InvoiceOut,
    InvoiceOwnerOut,
    InvoicePreview,
    InvoiceSummary,
)
from app.services import compliance as compliance_service
from app.services import invoice_pdf
from app.services import returns as return_service
from app.services import sales as sales_service

router = APIRouter(prefix="/invoices", tags=["invoices"])


@router.post("/preview", response_model=InvoicePreview)
def preview_invoice(
    body: InvoiceCreate, principal: OwnerOrCounter, db: DbSession
) -> InvoicePreview:
    """Prices, tax, stock and totals for a bill being keyed. Nothing is saved, no cost is shown."""
    return sales_service.preview(
        db,
        body,
        is_owner=principal.is_owner,
        can_access=principal.can_access_location(body.location_id),
        actor_id=principal.user_id,
    )


@router.post("", response_model=InvoiceOwnerOut | InvoiceOut, status_code=status.HTTP_201_CREATED)
def create_invoice(
    body: InvoiceCreate,
    principal: OwnerOrCounter,
    db: DbSession,
    response: Response,
    idempotency_key: Annotated[str | None, Header(max_length=80)] = None,
) -> InvoiceOwnerOut | InvoiceOut:
    """Save the bill. A repeated Idempotency-Key returns the first bill instead of a second."""
    invoice, created = sales_service.create(
        db,
        body,
        actor_id=principal.user_id,
        is_owner=principal.is_owner,
        can_access=principal.can_access_location(body.location_id),
        idempotency_key=idempotency_key,
    )
    if not created:
        response.status_code = status.HTTP_200_OK
    return sales_service.invoice_view(db, invoice, principal.sees_cost)


@router.get("", response_model=Page[InvoiceSummary])
def list_invoices(
    principal: CurrentPrincipal,
    db: DbSession,
    party_id: int | None = None,
    q: str | None = None,
    date_from: date | None = None,
    date_to: date | None = None,
    payment_status: PaymentStatus | None = None,
    limit: Annotated[int, Query(ge=1, le=200)] = 50,
    offset: Annotated[int, Query(ge=0)] = 0,
) -> Page[InvoiceSummary]:
    scope = principal.location_ids if principal.role is Role.COUNTER else None
    rows, total, open_by_ref = sales_service.list_invoices(
        db,
        location_ids=scope,
        party_id=party_id,
        q=q,
        date_from=date_from,
        date_to=date_to,
        limit=limit,
        offset=offset,
        payment_status=payment_status,
    )
    return Page[InvoiceSummary](
        items=[sales_service.summary(db, r, open_by_ref) for r in rows],
        total=total,
        limit=limit,
        offset=offset,
    )


@router.get("/{invoice_id}", response_model=InvoiceOwnerOut | InvoiceOut)
def get_invoice(
    invoice_id: int, principal: CurrentPrincipal, db: DbSession
) -> InvoiceOwnerOut | InvoiceOut:
    invoice = sales_service.get_invoice(db, invoice_id)
    if not principal.can_access_location(invoice.location_id):
        raise NotFoundError("Invoice not found")
    return sales_service.invoice_view(db, invoice, principal.sees_cost)


@router.post(
    "/{invoice_id}/cancel", response_model=CreditNoteOut, status_code=status.HTTP_201_CREATED
)
def cancel_invoice(
    invoice_id: int, body: InvoiceCancel, principal: OwnerOnly, db: DbSession
) -> CreditNoteOut:
    """Cancel the whole bill. Nothing is deleted (B16): a credit note for every line reverses it."""
    note = return_service.cancel_invoice(
        db,
        invoice_id,
        body.reason,
        actor_id=principal.user_id,
        can_access=principal.can_access_location,
    )
    return return_service.credit_view(db, note)


@router.get("/{invoice_id}/pdf", response_class=Response)
def invoice_pdf_file(
    invoice_id: int, principal: CurrentPrincipal, db: DbSession, copy: str = "original"
) -> Response:
    """A4 tax invoice. `copy` is original, duplicate or triplicate (printed in the corner)."""
    invoice = sales_service.get_invoice(db, invoice_id)
    if not principal.can_access_location(invoice.location_id):
        raise NotFoundError("Invoice not found")
    label = {
        "original": "Original for recipient",
        "duplicate": "Duplicate for transporter",
        "triplicate": "Triplicate for supplier",
    }.get(copy, "Original for recipient")
    bill = compliance_service.live_eway(db, invoice.id)
    irn = compliance_service.live_einvoice(db, invoice.id)
    pdf = invoice_pdf.DEFAULT_RENDERER.render(
        db,
        invoice,
        copy_label=label,
        eway_no=bill.number if bill else None,
        irn=invoice_pdf.irn_print(irn) if irn else None,
    )
    return Response(
        pdf,
        media_type="application/pdf",
        headers={
            "Content-Disposition": f'inline; filename="{invoice.number.replace("/", "-")}.pdf"'
        },
    )
