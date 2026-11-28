import { useState } from "react";

import { toFormError } from "@/api/errors";
import { useCancelInvoice } from "@/api/returns";
import { Button } from "@/components/Button";
import styles from "@/components/Ledger.module.css";

/** Owner only. A bill is never deleted (B16): cancelling issues a credit note for all of it,
 * which puts the stock back and takes the amount off the customer's account. One confirm step,
 * no reason asked. */
export function CancelBill({
  invoiceId,
  paidAtBilling,
}: {
  invoiceId: number;
  paidAtBilling: string;
}) {
  const cancel = useCancelInvoice();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function confirm() {
    setError(null);
    try {
      await cancel.mutateAsync({ id: invoiceId });
      setOpen(false);
    } catch (err) {
      setError(toFormError(err).message);
    }
  }

  if (!open) {
    return (
      <div className={styles.actions}>
        <Button variant="ghost" onClick={() => setOpen(true)}>
          Cancel bill
        </Button>
      </div>
    );
  }
  return (
    <div className={styles.subsection} onKeyDown={(e) => e.key === "Escape" && setOpen(false)}>
      <h3>Cancel this bill</h3>
      <p className={styles.sub}>
        The bill keeps its number and stays on record. A credit note reverses all of it: the stock
        goes back and the customer no longer owes it.
        {Number(paidAtBilling) > 0
          ? " Money taken with the bill stays on the customer's account as credit."
          : ""}
      </p>
      {error ? (
        <p role="alert" className={styles.formError}>
          {error}
        </p>
      ) : null}
      <div className={styles.actions}>
        <Button
          variant="primary"
          autoFocus
          disabled={cancel.isPending}
          onClick={() => void confirm()}
        >
          {cancel.isPending ? "Cancelling…" : "Cancel the bill"}
        </Button>
        <Button onClick={() => setOpen(false)}>Keep it</Button>
      </div>
    </div>
  );
}
