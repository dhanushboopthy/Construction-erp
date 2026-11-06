import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from "lucide-react";

import styles from "./Pager.module.css";

/** The page numbers to show: the first, the last, and the neighbours of the current one. */
export function pageWindow(page: number, pages: number): (number | "gap")[] {
  if (pages <= 5) return Array.from({ length: pages }, (_, i) => i + 1);
  const shown = new Set([1, pages, page - 1, page, page + 1]);
  const out: (number | "gap")[] = [];
  let last = 0;
  for (const n of [...shown].filter((n) => n >= 1 && n <= pages).sort((a, b) => a - b)) {
    if (last && n - last > 1) out.push("gap");
    out.push(n);
    last = n;
  }
  return out;
}

/**
 * "Showing 1 to 25 of 125 bills" and the page buttons under a list. Pages count from 1; the
 * current one is `aria-current="page"`. The screen keeps `page` and `size` in the URL.
 */
export function Pager({
  page,
  size,
  total,
  noun,
  onPage,
}: {
  page: number;
  size: number;
  total: number;
  /** Plural of what is listed: "bills". */
  noun: string;
  onPage: (page: number) => void;
}) {
  const pages = Math.max(1, Math.ceil(total / size));
  const current = Math.min(Math.max(1, page), pages);
  const from = total === 0 ? 0 : (current - 1) * size + 1;
  const to = Math.min(current * size, total);
  const go = (n: number) => () => onPage(n);

  return (
    <nav className={styles.pager} aria-label={`${noun} pages`}>
      <p className={styles.summary} role="status">
        Showing {from} to {to} of {total} {noun}
      </p>
      {pages > 1 ? (
        <ul className={styles.buttons}>
          <li>
            <button type="button" aria-label="First page" disabled={current === 1} onClick={go(1)}>
              <ChevronsLeft size={16} aria-hidden="true" />
            </button>
          </li>
          <li>
            <button
              type="button"
              aria-label="Previous page"
              disabled={current === 1}
              onClick={go(current - 1)}
            >
              <ChevronLeft size={16} aria-hidden="true" />
            </button>
          </li>
          {pageWindow(current, pages).map((n, i) =>
            n === "gap" ? (
              <li key={`gap-${i}`} aria-hidden="true" className={styles.gap}>
                …
              </li>
            ) : (
              <li key={n}>
                <button
                  type="button"
                  aria-label={`Page ${n}`}
                  aria-current={n === current ? "page" : undefined}
                  className={n === current ? styles.current : undefined}
                  onClick={go(n)}
                >
                  {n}
                </button>
              </li>
            ),
          )}
          <li>
            <button
              type="button"
              aria-label="Next page"
              disabled={current === pages}
              onClick={go(current + 1)}
            >
              <ChevronRight size={16} aria-hidden="true" />
            </button>
          </li>
          <li>
            <button
              type="button"
              aria-label="Last page"
              disabled={current === pages}
              onClick={go(pages)}
            >
              <ChevronsRight size={16} aria-hidden="true" />
            </button>
          </li>
        </ul>
      ) : null}
    </nav>
  );
}
