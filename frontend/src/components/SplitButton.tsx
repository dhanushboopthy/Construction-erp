import { ChevronDown } from "lucide-react";
import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";

import { Button } from "./Button";
import styles from "./SplitButton.module.css";
import { usePopover } from "./usePopover";

export interface SplitAction {
  label: string;
  onSelect: () => void;
}

/**
 * A primary action with a menu of related ones beside it. The arrow button is a menu button
 * (`aria-haspopup`, `aria-expanded`): Down or Enter opens it, Up/Down move, Enter picks, Escape
 * closes and returns focus to the arrow.
 */
export function SplitButton({
  children,
  onClick,
  actions,
  menuLabel = "More save options",
  type = "button",
  disabled,
}: {
  children: ReactNode;
  onClick?: () => void;
  actions: SplitAction[];
  menuLabel?: string;
  type?: "button" | "submit";
  disabled?: boolean;
}) {
  const menuId = useId();
  const pop = usePopover<HTMLDivElement>();
  const [active, setActive] = useState(0);
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([]);

  function openAt(index: number) {
    setActive(index);
    pop.setOpen(true);
    requestAnimationFrame(() => itemRefs.current[index]?.focus());
  }

  function closeAndFocusArrow() {
    pop.close();
    pop.rootRef.current?.querySelector<HTMLElement>("[aria-haspopup]")?.focus();
  }

  function onTriggerKey(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      openAt(event.key === "ArrowDown" ? 0 : actions.length - 1);
    }
  }

  function onMenuKey(event: KeyboardEvent<HTMLDivElement>) {
    const last = actions.length - 1;
    let next: number | null = null;
    if (event.key === "ArrowDown") next = active >= last ? 0 : active + 1;
    else if (event.key === "ArrowUp") next = active <= 0 ? last : active - 1;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = last;
    else if (event.key === "Tab") pop.close();
    else if (event.key === "Escape") {
      event.preventDefault();
      closeAndFocusArrow();
    }
    if (next !== null) {
      event.preventDefault();
      setActive(next);
      itemRefs.current[next]?.focus();
    }
  }

  return (
    <div className={styles.root} ref={pop.rootRef}>
      <Button
        variant="primary"
        type={type}
        className={styles.main}
        onClick={onClick}
        disabled={disabled}
      >
        {children}
      </Button>
      <Button
        variant="primary"
        className={styles.arrow}
        aria-label={menuLabel}
        aria-haspopup="menu"
        aria-expanded={pop.open}
        aria-controls={pop.open ? menuId : undefined}
        disabled={disabled}
        onKeyDown={onTriggerKey}
        onClick={() => (pop.open ? pop.close() : openAt(0))}
      >
        <ChevronDown size={18} aria-hidden="true" />
      </Button>
      {pop.open ? (
        <div id={menuId} role="menu" className={styles.menu} onKeyDown={onMenuKey}>
          {actions.map((a, i) => (
            <button
              key={a.label}
              type="button"
              role="menuitem"
              tabIndex={i === active ? 0 : -1}
              ref={(el) => {
                itemRefs.current[i] = el;
              }}
              className={styles.item}
              onClick={() => {
                closeAndFocusArrow();
                a.onSelect();
              }}
            >
              {a.label}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
