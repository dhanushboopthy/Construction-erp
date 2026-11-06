import { Ellipsis, Eye, FileText, Plus, Printer } from "lucide-react";
import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router";

import { usePendingEway } from "@/api/compliance";
import { toFormError } from "@/api/errors";
import { openFile } from "@/api/client";
import { useInvoice, useInvoices, type InvoiceFull } from "@/api/sales";
import type { InvoiceOwner, InvoiceSummary } from "@/api/types";
import { useAuth } from "@/auth/AuthContext";
import { Attachments } from "@/components/Attachments";
import { Button } from "@/components/Button";
import {
  DataTable,
  DateCell,
  PrimaryCell,
  RowIconButton,
  TileCell,
  type Column,
} from "@/components/DataTable";
import { PageHeader } from "@/components/PageHeader";
import { Pager } from "@/components/Pager";
import { StatusPill } from "@/components/StatusPill";
import { TableToolbar } from "@/components/TableToolbar";
import styles from "@/components/Ledger.module.css";
import { useComboFor, useShortcut } from "@/shortcuts/ShortcutsContext";
import { useTableFilters } from "@/hooks/useTableFilters";
import { formatMoney, plural, trimDecimal } from "@/lib/format";

import { CancelBill } from "./CancelBill";
import { DirectLink } from "./DirectLink";
import { EwayPanel } from "./EwayPanel";
import { InvoiceReturn } from "./InvoiceReturn";

const isOwnerInvoice = (i: InvoiceFull): i is InvoiceOwner => "profit" in i;

const PAGE_SIZE = 25;
type PaymentStatus = "paid" | "partial" | "unpaid";
const PAYMENT_STATUSES: PaymentStatus[] = ["paid", "partial", "unpaid"];

export function SalesPage() {
  const { user } = useAuth();
  // The user's own key for a new bill (they can change it), else the default.
  const newKey = useComboFor("new") ?? "Alt+N";
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const openId = params.get("open") ? Number(params.get("open")) : null;
  const filters = useTableFilters();
  const q = filters.q;
  // Paid, partial and unpaid are worked out by the server, so the page is cut there. E-way
  // pending and cancelled are found among up to 200 bills here, and cut into pages locally.
  const byPayment = PAYMENT_STATUSES.includes(filters.status as PaymentStatus);
  const byLocal = filters.status === "eway_pending" || filters.status === "cancelled";
  const page = Math.max(1, Number(filters.get("page")) || 1);
  const list = useInvoices(q, {
    paymentStatus: byPayment ? (filters.status as PaymentStatus) : undefined,
    from: filters.from || undefined,
    to: filters.to || undefined,
    limit: byLocal ? 200 : PAGE_SIZE,
    offset: byLocal ? 0 : (page - 1) * PAGE_SIZE,
  });
  const detail = useInvoice(openId);
  const pending = usePendingEway();
  const [pdfError, setPdfError] = useState<string | null>(null);
  const canBill = user?.role === "owner" || user?.role === "counter";
  useShortcut("new", () => canBill && void navigate("/sales/new"));
  // Opening a bill keeps the search and the status filter in the URL.
  const setOpen = (id: number | null) =>
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      if (id === null) next.delete("open");
      else next.set("open", String(id));
      return next;
    });
  const waiting = new Set((pending.data ?? []).map((p) => p.invoice_id));
  const columns: Column<InvoiceSummary>[] = [
    {
      id: "number",
      header: "Bill No.",
      cell: (r) => <TileCell icon={FileText}>{r.number}</TileCell>,
    },
    {
      id: "customer",
      header: "Customer",
      cell: (r) => (
        <PrimaryCell name={r.party_name} sub={`${r.location_code} · ${r.supply_type}`} />
      ),
    },
    { id: "date", header: "Bill Date", cell: (r) => <DateCell iso={r.invoice_date} /> },
    {
      id: "total",
      header: "Amount",
      numeric: true,
      cell: (r) => <strong>₹{formatMoney(r.grand_total)}</strong>,
    },
    {
      id: "status",
      header: "Payment Status",
      cell: (r) => (
        <span className={styles.pills}>
          {r.cancelled_by ? (
            <StatusPill tone="neutral" label="Cancelled" />
          ) : r.payment_status === "paid" ? (
            <StatusPill tone="good" label="Paid" />
          ) : r.payment_status === "partial" ? (
            <StatusPill tone="warn" label="Partial" />
          ) : r.payment_status === "unpaid" ? (
            <StatusPill tone="critical" label="Unpaid" />
          ) : (
            <StatusPill tone="good" label="Posted" />
          )}
          {!r.cancelled_by && waiting.has(r.id) ? (
            <StatusPill tone="warn" label="E-way bill pending" />
          ) : null}
        </span>
      ),
    },
  ];
  const statusOf = (r: InvoiceSummary) =>
    r.cancelled_by ? "cancelled" : waiting.has(r.id) ? "eway_pending" : "posted";
  const items = list.data?.items ?? [];
  const matching = byLocal ? items.filter((r) => statusOf(r) === filters.status) : items;
  const rows = byLocal ? matching.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE) : matching;
  const total = byLocal ? matching.length : (list.data?.total ?? 0);

  async function print(id: number, copy: string) {
    setPdfError(null);
    try {
      await openFile(`/invoices/${id}/pdf?copy=${copy}`);
    } catch (err) {
      setPdfError(toFormError(err).message);
    }
  }

  const inv = detail.data;
  return (
    <section aria-labelledby="sales-title" className={styles.page}>
      <PageHeader
        eyebrow="Sales"
        title="Sales Bills"
        titleId="sales-title"
        subtitle={`GST invoices, newest first.${canBill ? ` ${newKey} new bill.` : ""}`}
        actions={
          <>
            <Button variant="secondary" onClick={() => void navigate("/sales/quotes")}>
              <FileText size={18} aria-hidden="true" /> Quotations &amp; Proforma
            </Button>
            {canBill ? (
              <Button
                variant="primary"
                onClick={() => void navigate("/sales/new")}
                aria-keyshortcuts={newKey}
              >
                <Plus size={18} aria-hidden="true" /> New Bill
              </Button>
            ) : null}
          </>
        }
      />
      {canBill && pending.data && pending.data.length > 0 ? (
        <p role="status" className={styles.callout}>
          {plural(pending.data.length, "delivered bill")} still without an e-way bill:{" "}
          {pending.data.slice(0, 5).map((p, i) => (
            <span key={p.invoice_id}>
              {i > 0 ? ", " : ""}
              <button
                type="button"
                className={styles.rowButton}
                onClick={() => setOpen(p.invoice_id)}
              >
                {p.number}
              </button>
            </span>
          ))}
          {pending.data.length > 5 ? " and more" : ""}
        </p>
      ) : null}
      <TableToolbar
        filters={filters}
        searchPlaceholder="Bill number or customer"
        statusOptions={[
          { value: "paid", label: "Paid" },
          { value: "partial", label: "Partial" },
          { value: "unpaid", label: "Unpaid" },
          { value: "eway_pending", label: "E-way bill pending" },
          { value: "cancelled", label: "Cancelled" },
        ]}
        dateRange
      />
      <div className={styles.split}>
        <DataTable
          caption="Sales bills"
          columns={columns}
          rows={rows}
          rowKey={(r) => r.id}
          selectedKey={openId}
          onOpen={(r) => setOpen(r.id)}
          loading={list.isPending}
          error={list.isError ? "Bills could not be loaded." : null}
          onRetry={() => void list.refetch()}
          empty={
            q || filters.status || filters.from || filters.to
              ? "No bills match."
              : canBill
                ? `No bills yet. Press ${newKey} to make the first one.`
                : "No bills yet."
          }
          rowActions={(r) => (
            <>
              <RowIconButton
                label={`View ${r.number}`}
                icon={Eye}
                onClick={() => void navigate(`/sales/${r.id}`)}
              />
              <RowIconButton
                label={`Print ${r.number}`}
                icon={Printer}
                onClick={() => void print(r.id, "original")}
              />
              <RowIconButton
                label={`More actions for ${r.number}`}
                icon={Ellipsis}
                onClick={() => setOpen(r.id)}
              />
            </>
          )}
          footer={
            list.isSuccess ? (
              <Pager
                page={page}
                size={PAGE_SIZE}
                total={total}
                noun="bills"
                onPage={(n) => filters.set("page", n > 1 ? String(n) : "")}
              />
            ) : undefined
          }
        />
        {inv ? (
          <aside
            className={styles.panel}
            aria-labelledby="inv-title"
            onKeyDown={(e) => e.key === "Escape" && setOpen(null)}
          >
            <div className={styles.panelHead}>
              <h2 id="inv-title">{inv.number}</h2>
              <Button variant="ghost" onClick={() => setOpen(null)}>
                Close
              </Button>
            </div>
            <p className={styles.sub}>
              {inv.bill_to_name} · {inv.invoice_date} · {inv.supply_type}
              {inv.ship_to_name
                ? ` · deliver to ${inv.ship_to_name}`
                : " · collected from the shop"}
            </p>
            {inv.cancelled_by ? (
              <p role="status" className={styles.callout}>
                Cancelled by credit note {inv.cancelled_by}. The bill stays on record.
              </p>
            ) : null}
            <div className={styles.actions}>
              <Button
                variant="primary"
                allowWhenReadOnly
                onClick={() => void print(inv.id, "original")}
              >
                Print A4 bill
              </Button>
              <Button onClick={() => void print(inv.id, "duplicate")}>Duplicate copy</Button>
            </div>
            {pdfError ? (
              <p role="alert" className={styles.formError}>
                {pdfError}
              </p>
            ) : null}
            {inv.lines.map((l) => (
              <div key={l.id} className={styles.stack}>
                <strong>{l.description}</strong>
                <span className={styles.kv}>
                  <span>
                    {trimDecimal(l.quantity)} {l.unit} at ₹{trimDecimal(l.rate)}/{l.base_unit}
                    {l.weight_flagged
                      ? ` · slip ${trimDecimal(l.slip_weight ?? "0")} ${l.base_unit}, differs ${l.weight_variance_pct}%`
                      : ""}
                    {Number(l.returned_qty) > 0
                      ? ` · ${trimDecimal(l.returned_qty)} ${l.base_unit} returned`
                      : ""}
                  </span>
                  <span>{formatMoney(l.taxable)}</span>
                </span>
                {(l.lots ?? []).length > 0 ? (
                  <span className={styles.sub}>
                    From stock:{" "}
                    {(l.lots ?? [])
                      .map((x) => `${x.label} (${trimDecimal(x.quantity)})`)
                      .join(", ")}
                  </span>
                ) : null}
                {"cost_per_unit" in l ? (
                  <span className={styles.kv}>
                    <span>
                      Profit on this line
                      {l.drop_ship_purchase ? ` · supplied by ${l.drop_ship_purchase}` : ""}
                    </span>
                    <span>{formatMoney(l.profit)}</span>
                  </span>
                ) : null}
                {"cost_per_unit" in l &&
                l.fulfilment_source === "direct" &&
                !l.drop_ship_purchase ? (
                  <DirectLink lineId={l.id} itemId={l.item_id} />
                ) : null}
              </div>
            ))}
            <span className={styles.kv}>
              <span>Taxable</span>
              <span>{formatMoney(inv.taxable_value)}</span>
            </span>
            <span className={styles.kv}>
              <span>{inv.supply_kind === "intra_state" ? "CGST + SGST" : "IGST"}</span>
              <span>
                {formatMoney(String(Number(inv.cgst) + Number(inv.sgst) + Number(inv.igst)))}
              </span>
            </span>
            <div className={styles.billTotal}>
              <span>Bill total</span>
              <strong>₹{formatMoney(inv.grand_total)}</strong>
            </div>
            {isOwnerInvoice(inv) ? (
              <p className={styles.sub}>
                Profit on this bill: ₹{formatMoney(inv.profit)}
                {Number(inv.freight) > 0 ? ` (after freight ₹${formatMoney(inv.freight)})` : ""}
              </p>
            ) : null}
            <Attachments
              key={`a${inv.id}`}
              refType="sales_invoice"
              refId={inv.id}
              canAdd={canBill}
            />
            {canBill && inv.ship_to_name ? (
              <EwayPanel key={`e${inv.id}`} invoiceId={inv.id} owner={user?.role === "owner"} />
            ) : null}
            {canBill && !inv.cancelled_by ? <InvoiceReturn key={inv.id} inv={inv} /> : null}
            {user?.role === "owner" && !inv.cancelled_by ? (
              <CancelBill
                key={`c${inv.id}`}
                invoiceId={inv.id}
                paidAtBilling={inv.paid_at_billing}
              />
            ) : null}
          </aside>
        ) : null}
      </div>
    </section>
  );
}
