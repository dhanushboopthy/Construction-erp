import { ChevronRight, Download, Printer, Share2 } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";

import { downloadFile, openFile, shareFile } from "@/api/client";
import { toFormError } from "@/api/errors";
import { useInvoice, type InvoiceFull } from "@/api/sales";
import { useTenant } from "@/api/tenant";
import type { InvoiceOwner } from "@/api/types";
import { useAuth } from "@/auth/AuthContext";
import { Attachments } from "@/components/Attachments";
import { Button } from "@/components/Button";
import styles from "@/components/Ledger.module.css";
import { PageHeader } from "@/components/PageHeader";
import { StatusPill } from "@/components/StatusPill";
import { formatDayPadded, formatMoney, trimDecimal } from "@/lib/format";

import { CancelBill } from "./CancelBill";
import { DirectLink } from "./DirectLink";
import { EwayPanel } from "./EwayPanel";
import { InvoiceReturn } from "./InvoiceReturn";
import view from "./BillViewPage.module.css";

const isOwnerInvoice = (i: InvoiceFull): i is InvoiceOwner => "profit" in i;

/**
 * One bill on its own page (`/sales/:id`): the company as seller, the customer as buyer, the
 * lines, the tax by rate and the total. Print, download and share all use the server's PDF.
 */
export function BillViewPage() {
  const { id } = useParams();
  const invoiceId = Number(id);
  const navigate = useNavigate();
  const { user } = useAuth();
  const tenant = useTenant();
  const detail = useInvoice(Number.isFinite(invoiceId) ? invoiceId : null);
  const [fileError, setFileError] = useState<string | null>(null);
  const inv = detail.data;
  const canBill = user?.role === "owner" || user?.role === "counter";

  async function run(action: () => Promise<void>) {
    setFileError(null);
    try {
      await action();
    } catch (err) {
      setFileError(toFormError(err).message);
    }
  }

  const crumbs = (
    <nav aria-label="Breadcrumb" className={styles.crumbs}>
      <Link to="/sales">Sales Bills</Link>
      <ChevronRight size={14} aria-hidden="true" />
      <span aria-current="page">{inv ? inv.number : "Bill"}</span>
    </nav>
  );

  if (!inv) {
    return (
      <section aria-labelledby="bill-view-title" className={styles.page}>
        {crumbs}
        <PageHeader title="Sales Bill" titleId="bill-view-title" />
        {detail.isError ? (
          <p role="alert" className={styles.formError}>
            This bill could not be found.{" "}
            <Button variant="ghost" onClick={() => void navigate("/sales")}>
              Back to Sales Bills
            </Button>
          </p>
        ) : (
          <p className={styles.sub}>Loading the bill…</p>
        )}
      </section>
    );
  }

  const pdf = `/invoices/${inv.id}/pdf?copy=original`;
  const intra = inv.supply_kind === "intra_state";
  const tax = Number(inv.cgst) + Number(inv.sgst) + Number(inv.igst);

  return (
    <section aria-labelledby="bill-view-title" className={styles.page}>
      {crumbs}
      <PageHeader
        title={`Sales Bill ${inv.number}`}
        titleId="bill-view-title"
        subtitle={`${formatDayPadded(inv.invoice_date)} · ${inv.supply_type}`}
        actions={
          <>
            <Button
              allowWhenReadOnly
              onClick={() => void run(() => shareFile(pdf, `${inv.number}.pdf`))}
            >
              <Share2 size={18} aria-hidden="true" /> Share
            </Button>
            <Button
              allowWhenReadOnly
              onClick={() => void run(() => downloadFile(pdf, `${inv.number}.pdf`))}
            >
              <Download size={18} aria-hidden="true" /> Download PDF
            </Button>
            <Button
              variant="primary"
              allowWhenReadOnly
              onClick={() => void run(() => openFile(pdf))}
            >
              <Printer size={18} aria-hidden="true" /> Print
            </Button>
          </>
        }
      />
      {fileError ? (
        <p role="alert" className={styles.formError}>
          {fileError}
        </p>
      ) : null}
      {inv.cancelled_by ? (
        <p role="status" className={styles.callout}>
          Cancelled by credit note {inv.cancelled_by}. The bill stays on record.
        </p>
      ) : null}

      <div className={view.parties}>
        <article className={view.card} aria-label="Seller">
          <h2>Seller</h2>
          <p className={view.name}>{tenant.data?.name ?? "Your company"}</p>
          <p className={styles.sub}>
            {inv.location_code ? `Billed from ${inv.location_code}` : null}
            {tenant.data?.tagline ? ` · ${tenant.data.tagline}` : null}
          </p>
        </article>
        <article className={view.card} aria-label="Bill to">
          <h2>Bill to</h2>
          <p className={view.name}>{inv.bill_to_name}</p>
          <p className={styles.sub}>{inv.bill_to_address}</p>
          {inv.bill_to_gstin ? <p className={styles.sub}>GSTIN {inv.bill_to_gstin}</p> : null}
          <p className={styles.sub}>
            {inv.ship_to_name ? `Deliver to ${inv.ship_to_name}` : "Collected from the shop"} ·
            place of supply {inv.place_of_supply}
          </p>
        </article>
        <article className={view.card} aria-label="Bill details">
          <h2>Bill details</h2>
          <span className={styles.kv}>
            <span>Bill No.</span>
            <strong>{inv.number}</strong>
          </span>
          <span className={styles.kv}>
            <span>Bill Date</span>
            <span>{formatDayPadded(inv.invoice_date)}</span>
          </span>
          <span className={styles.kv}>
            <span>Status</span>
            {inv.cancelled_by ? (
              <StatusPill tone="neutral" label="Cancelled" />
            ) : (
              <StatusPill tone="good" label="Posted" />
            )}
          </span>
        </article>
      </div>

      <article className={view.card} aria-labelledby="bill-lines-title">
        <h2 id="bill-lines-title">Items</h2>
        <div className={view.scroll}>
          <table className={view.table}>
            <caption className="visually-hidden">Items on this bill</caption>
            <thead>
              <tr>
                <th scope="col">#</th>
                <th scope="col">Item</th>
                <th scope="col" className={view.num}>
                  Qty
                </th>
                <th scope="col" className={view.num}>
                  Rate (₹)
                </th>
                <th scope="col" className={view.num}>
                  GST %
                </th>
                <th scope="col" className={view.num}>
                  Amount (₹)
                </th>
              </tr>
            </thead>
            <tbody>
              {inv.lines.map((l, i) => (
                <tr key={l.id}>
                  <td>{i + 1}</td>
                  <td>
                    <strong>{l.description}</strong>
                    {l.weight_flagged ? (
                      <span className={styles.sub}>
                        {" "}
                        slip {trimDecimal(l.slip_weight ?? "0")} {l.base_unit}, differs{" "}
                        {l.weight_variance_pct}%
                      </span>
                    ) : null}
                    {Number(l.returned_qty) > 0 ? (
                      <span className={styles.sub}>
                        {" "}
                        {trimDecimal(l.returned_qty)} {l.base_unit} returned
                      </span>
                    ) : null}
                    {(l.lots ?? []).length > 0 ? (
                      <span className={styles.sub}>
                        {" "}
                        From stock:{" "}
                        {(l.lots ?? [])
                          .map((x) => `${x.label} (${trimDecimal(x.quantity)})`)
                          .join(", ")}
                      </span>
                    ) : null}
                    {"cost_per_unit" in l ? (
                      <span className={styles.sub}>
                        {" "}
                        Profit on this line ₹{formatMoney(l.profit)}
                        {l.drop_ship_purchase ? ` · supplied by ${l.drop_ship_purchase}` : ""}
                      </span>
                    ) : null}
                    {"cost_per_unit" in l &&
                    l.fulfilment_source === "direct" &&
                    !l.drop_ship_purchase ? (
                      <DirectLink lineId={l.id} itemId={l.item_id} />
                    ) : null}
                  </td>
                  <td className={view.num}>
                    {trimDecimal(l.quantity)} {l.unit}
                  </td>
                  <td className={view.num}>
                    {trimDecimal(l.rate)}/{l.base_unit}
                  </td>
                  <td className={view.num}>{trimDecimal(l.gst_rate)}%</td>
                  <td className={view.num}>{formatMoney(l.taxable)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </article>

      <div className={view.bottom}>
        <article className={view.card} aria-labelledby="bill-notes-title">
          <h2 id="bill-notes-title">Additional details</h2>
          <p className={styles.sub}>{inv.remark || "No notes on this bill."}</p>
          {isOwnerInvoice(inv) ? (
            <p className={styles.sub}>
              Profit on this bill: ₹{formatMoney(inv.profit)}
              {Number(inv.freight) > 0 ? ` (after freight ₹${formatMoney(inv.freight)})` : ""}
            </p>
          ) : null}
        </article>
        <article className={view.card} aria-labelledby="bill-summary-title">
          <h2 id="bill-summary-title">Bill Summary</h2>
          <span className={styles.kv}>
            <span>Taxable value</span>
            <span>₹{formatMoney(inv.taxable_value)}</span>
          </span>
          {intra ? (
            <>
              <span className={styles.kv}>
                <span>CGST</span>
                <span>₹{formatMoney(inv.cgst)}</span>
              </span>
              <span className={styles.kv}>
                <span>SGST</span>
                <span>₹{formatMoney(inv.sgst)}</span>
              </span>
            </>
          ) : (
            <span className={styles.kv}>
              <span>IGST</span>
              <span>₹{formatMoney(inv.igst)}</span>
            </span>
          )}
          <span className={styles.kv}>
            <span>Total tax</span>
            <span>₹{formatMoney(String(tax))}</span>
          </span>
          <div className={`${styles.billTotal} ${view.total}`}>
            <span>Bill total</span>
            <strong>₹{formatMoney(inv.grand_total)}</strong>
          </div>
        </article>
      </div>

      <Attachments refType="sales_invoice" refId={inv.id} canAdd={canBill} />
      {canBill && inv.ship_to_name ? (
        <EwayPanel invoiceId={inv.id} owner={user?.role === "owner"} />
      ) : null}
      {canBill && !inv.cancelled_by ? <InvoiceReturn inv={inv} /> : null}
      {user?.role === "owner" && !inv.cancelled_by ? (
        <CancelBill invoiceId={inv.id} paidAtBilling={inv.paid_at_billing} />
      ) : null}
    </section>
  );
}
