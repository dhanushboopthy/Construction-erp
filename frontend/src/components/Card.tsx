import type { LucideIcon } from "lucide-react";
import { useId, type ReactNode } from "react";

import styles from "./Card.module.css";

/**
 * A white card on the page. With a `title` it gets a header: an orange outline icon (decorative),
 * the title, and an optional `actions` slot on the right. The card is a labelled region only
 * when it has a title.
 */
export function Card({
  title,
  icon: Icon,
  actions,
  children,
  className,
}: {
  title?: string;
  icon?: LucideIcon;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  const titleId = useId();
  return (
    <section
      className={[styles.card, className].filter(Boolean).join(" ")}
      aria-labelledby={title ? titleId : undefined}
    >
      {title ? (
        <header className={styles.header}>
          <h2 id={titleId} className={styles.title}>
            {Icon ? (
              <Icon size={20} strokeWidth={2} className={styles.icon} aria-hidden="true" />
            ) : null}
            {title}
          </h2>
          {actions ? <div className={styles.actions}>{actions}</div> : null}
        </header>
      ) : null}
      {children}
    </section>
  );
}
