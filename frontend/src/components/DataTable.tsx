import { CalendarDays, ChevronRight, type LucideIcon } from "lucide-react";
import type { KeyboardEvent, ReactNode } from "react";

import { moveRowFocus } from "@/hooks/useKeys";
import { formatDayPadded } from "@/lib/format";

import { Avatar } from "./Avatar";
import { Button } from "./Button";
import styles from "./DataTable.module.css";
import { scrollRegion } from "./scrollRegion";

export interface Column<T> {
  id: string;
  header: string;
  cell: (row: T) => ReactNode;
  /** Money and quantities: right aligned, tabular figures. */
  numeric?: boolean;
}

/** Left/Right move between one row's icon buttons (D12); Up/Down stay with the row handler. */
function moveActionFocus(event: KeyboardEvent<HTMLElement>): void {
  if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
  const buttons = Array.from(event.currentTarget.querySelectorAll<HTMLElement>("button"));
  const index = buttons.indexOf(document.activeElement as HTMLElement);
  if (index < 0) return;
  const next = index + (event.key === "ArrowRight" ? 1 : -1);
  const target = buttons[next];
  if (target) {
    event.preventDefault();
    target.focus();
  }
}

/** A square outlined icon button for `rowActions`. `label` must say which row: "Print BR-1". */
export function RowIconButton({
  label,
  icon: Icon,
  onClick,
}: {
  label: string;
  icon: LucideIcon;
  onClick: () => void;
}) {
  return (
    <button type="button" className={styles.iconAction} aria-label={label} onClick={onClick}>
      <Icon size={18} strokeWidth={2} aria-hidden="true" />
    </button>
  );
}

/** A first cell with a tinted icon tile, then the text. The icon is decorative. */
export function TileCell({ icon: Icon, children }: { icon: LucideIcon; children: ReactNode }) {
  return (
    <span className={styles.primary}>
      <span className={styles.tile} aria-hidden="true">
        <Icon size={20} strokeWidth={1.9} />
      </span>
      <span className={styles.name}>{children}</span>
    </span>
  );
}

/** A date with a calendar icon before it. */
export function DateCell({ iso }: { iso: string }) {
  return (
    <span className={styles.dateCell}>
      <CalendarDays size={16} aria-hidden="true" />
      {formatDayPadded(iso)}
    </span>
  );
}

/** The two-line first cell: the name (or title) over a quieter line, with an optional avatar. */
export function PrimaryCell({
  name,
  sub,
  avatar = false,
}: {
  name: string;
  sub?: ReactNode;
  avatar?: boolean;
}) {
  return (
    <span className={styles.primary}>
      {avatar ? <Avatar name={name} size={32} /> : null}
      <span className={styles.primaryText}>
        <span className={styles.name}>{name}</span>
        {sub ? <span className={styles.sub}>{sub}</span> : null}
      </span>
    </span>
  );
}

/**
 * The list pattern of every screen. Rows are 64 px with a two-line first cell, right-aligned
 * figures, a status column and a chevron. When `onOpen` is given the first cell is a button:
 * Up/Down move between rows, Enter opens, and the selected row carries the accent marker (the
 * "List + editor" pattern in docs/DESIGN.md). Loading, error and empty are drawn here.
 */
export function DataTable<T>({
  caption,
  columns,
  rows,
  rowKey,
  onOpen,
  selectedKey,
  loading = false,
  error,
  onRetry,
  empty,
  footer,
  rowActions,
}: {
  /** Names the table for screen readers. */
  caption: string;
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T) => string | number;
  onOpen?: (row: T) => void;
  selectedKey?: string | number | null;
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  /** Shown when there are no rows. */
  empty: ReactNode;
  footer?: ReactNode;
  /**
   * Icon buttons at the end of each row (view, print, more). They replace the chevron; give each
   * an accessible name that says which row it is for ("Print BR-000125").
   */
  rowActions?: (row: T) => ReactNode;
}) {
  if (loading) {
    return (
      <div className={styles.wrap}>
        <p role="status" className={styles.message}>
          Loading…
        </p>
      </div>
    );
  }
  if (error) {
    return (
      <div className={styles.wrap}>
        <div role="alert" className={`${styles.message} ${styles.error}`}>
          <p>{error}</p>
          {onRetry ? <Button onClick={onRetry}>Try again</Button> : null}
        </div>
      </div>
    );
  }
  if (rows.length === 0) {
    return (
      <div className={styles.wrap}>
        <p className={styles.message}>{empty}</p>
      </div>
    );
  }
  return (
    // With openable rows the row buttons already give the keyboard a way in; a table with none
    // needs the scroll box itself to be focusable.
    <div className={styles.wrap} {...(onOpen ? {} : scrollRegion(caption))}>
      <table className={styles.table} aria-label={caption}>
        <thead>
          <tr>
            {columns.map((c) => (
              <th key={c.id} scope="col" className={c.numeric ? styles.numeric : undefined}>
                {c.header}
              </th>
            ))}
            {rowActions ? (
              <th scope="col" className={styles.actionsHead}>
                Actions
              </th>
            ) : onOpen ? (
              <th scope="col" className={styles.chevronHead} aria-label="Open" />
            ) : null}
          </tr>
        </thead>
        <tbody onKeyDown={moveRowFocus}>
          {rows.map((row) => {
            const key = rowKey(row);
            const selected = selectedKey != null && selectedKey === key;
            return (
              <tr
                key={key}
                className={[styles.row, selected ? styles.selected : "", onOpen ? styles.open : ""]
                  .filter(Boolean)
                  .join(" ")}
                onClick={onOpen ? () => onOpen(row) : undefined}
              >
                {columns.map((c, i) => (
                  <td key={c.id} className={c.numeric ? `${styles.numeric} num` : undefined}>
                    {i === 0 && onOpen ? (
                      <button
                        type="button"
                        className={styles.rowButton}
                        data-row={key}
                        aria-current={selected ? "true" : undefined}
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpen(row);
                        }}
                      >
                        {c.cell(row)}
                      </button>
                    ) : (
                      c.cell(row)
                    )}
                  </td>
                ))}
                {rowActions ? (
                  <td className={styles.actions} onClick={(e) => e.stopPropagation()}>
                    <span className={styles.actionButtons} onKeyDown={moveActionFocus}>
                      {rowActions(row)}
                    </span>
                  </td>
                ) : onOpen ? (
                  <td className={styles.chevron}>
                    <ChevronRight size={18} aria-hidden="true" />
                  </td>
                ) : null}
              </tr>
            );
          })}
        </tbody>
      </table>
      {footer ? <div className={styles.footer}>{footer}</div> : null}
    </div>
  );
}
