import { ChevronRight } from "lucide-react";
import { Fragment } from "react";
import { Link } from "react-router";

import styles from "./Breadcrumb.module.css";

export interface Crumb {
  label: string;
  /** Omit on the last item: it is the current page. */
  to?: string;
}

/** The path to this screen. The last item is the current page and is not a link. */
export function Breadcrumb({ items }: { items: Crumb[] }) {
  return (
    <nav aria-label="Breadcrumb" className={styles.crumbs}>
      {items.map((item, i) => {
        const last = i === items.length - 1;
        return (
          <Fragment key={`${i}-${item.label}`}>
            {last || !item.to ? (
              <span aria-current={last ? "page" : undefined}>{item.label}</span>
            ) : (
              <Link to={item.to}>{item.label}</Link>
            )}
            {last ? null : <ChevronRight size={14} aria-hidden="true" />}
          </Fragment>
        );
      })}
    </nav>
  );
}
