import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from "lucide-react";

import { pageWindow } from "@/lib/pageWindow";

import styles from "./Pager.module.css";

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
                  data-brand-orange={n === current ? "" : undefined}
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
