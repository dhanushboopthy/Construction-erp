"""pipe sizes and purchase corrections

Revision ID: 0046
Revises: 0045
Create Date: 2026-11-28 09:00:00.000000+00:00

Hand written.

- Pipes are described by size in millimetres, not weight: `item.diameter_mm` (outer diameter)
  and `item.thickness_mm` (wall thickness), both optional.
- The owner may now edit or delete a purchase outright (SPEC 5.4, owner decision 2026-11-28).
  The 0014 triggers that refused DELETE on `purchase`, `purchase_line`, `purchase_cost` and
  UPDATE on `purchase_line`, `purchase_cost` are dropped. The ledgers stay append-only: an edit
  or delete appends reversing rows to the stock and supplier ledgers, and `audit_log` keeps
  the purchase as it was. Every other issued document keeps its triggers.
"""

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

revision: str = "0046"
down_revision: str | None = "0045"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

NO_DELETE = ["purchase", "purchase_line", "purchase_cost"]
NO_EDIT = ["purchase_line", "purchase_cost"]


def upgrade() -> None:
    op.add_column("item", sa.Column("diameter_mm", sa.Numeric(8, 2), nullable=True))
    op.add_column("item", sa.Column("thickness_mm", sa.Numeric(8, 2), nullable=True))
    for table in NO_DELETE:
        op.execute(f"DROP TRIGGER IF EXISTS {table}_no_delete ON {table}")
    for table in NO_EDIT:
        op.execute(f"DROP TRIGGER IF EXISTS {table}_no_edit ON {table}")


def downgrade() -> None:
    for table in NO_EDIT:
        op.execute(
            f"CREATE TRIGGER {table}_no_edit BEFORE UPDATE ON {table} "
            "FOR EACH ROW EXECUTE FUNCTION forbid_issued_edit()"
        )
    for table in NO_DELETE:
        op.execute(
            f"CREATE TRIGGER {table}_no_delete BEFORE DELETE ON {table} "
            "FOR EACH ROW EXECUTE FUNCTION forbid_issued_delete()"
        )
    op.drop_column("item", "thickness_mm")
    op.drop_column("item", "diameter_mm")
