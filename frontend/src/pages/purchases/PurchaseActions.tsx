import { useState } from "react";
import { useNavigate } from "react-router";

import { toFormError } from "@/api/errors";
import { useDeletePurchase } from "@/api/purchasing";
import type { PurchaseOwner } from "@/api/types";
import { Button } from "@/components/Button";
import styles from "@/components/Ledger.module.css";

/** Owner only: change or remove a saved purchase. Delete asks once, with no reason; the stock
 * comes out and the supplier is no longer owed for it. */
export function PurchaseActions({
  purchase,
  onDeleted,
}: {
  purchase: PurchaseOwner;
  onDeleted: (number: string) => void;
}) {
  const navigate = useNavigate();
  const remove = useDeletePurchase();
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function confirm() {
    setError(null);
    try {
      await remove.mutateAsync(purchase.id);
      onDeleted(purchase.number);
    } catch (err) {
      setError(toFormError(err).message);
    }
  }

  if (!confirming) {
    return (
      <div className={styles.actions}>
        <Button onClick={() => void navigate(`/purchases/${purchase.id}/edit`)}>
          Edit purchase
        </Button>
        <Button variant="ghost" onClick={() => setConfirming(true)}>
          Delete purchase
        </Button>
      </div>
    );
  }
  return (
    <div
      className={styles.subsection}
      onKeyDown={(e) => e.key === "Escape" && setConfirming(false)}
    >
      <h3>Delete {purchase.number}?</h3>
      <p className={styles.sub}>
        {purchase.mode === "stock" ? "Its stock comes out, and " : ""}
        {purchase.supplier_name} is no longer owed for bill {purchase.bill_no}. This cannot be
        undone.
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
          disabled={remove.isPending}
          onClick={() => void confirm()}
        >
          {remove.isPending ? "Deleting…" : "Delete the purchase"}
        </Button>
        <Button onClick={() => setConfirming(false)}>Keep it</Button>
      </div>
    </div>
  );
}
