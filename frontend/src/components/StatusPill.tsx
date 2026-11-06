import { Check, CircleAlert, CircleX, Clock, Info, Minus, type LucideIcon } from "lucide-react";

import styles from "./StatusPill.module.css";

export type PillTone = "good" | "warn" | "critical" | "neutral" | "accent" | "info";

const ICONS: Record<PillTone, LucideIcon> = {
  good: Check,
  warn: Clock,
  critical: CircleX,
  neutral: Minus,
  accent: CircleAlert,
  info: Info,
};

/**
 * A status as a word with an icon, never colour alone. `label` is required, so a pill without
 * text does not type-check. A soft tint with coloured text in both themes (the `--pill-*` tokens).
 */
export function StatusPill({
  tone,
  label,
  icon,
}: {
  tone: PillTone;
  label: string;
  /** Replaces the tone's default icon. */
  icon?: LucideIcon;
}) {
  const Icon = icon ?? ICONS[tone];
  return (
    <span className={styles.pill} data-tone={tone}>
      <Icon size={14} strokeWidth={2.4} aria-hidden="true" />
      {label}
    </span>
  );
}
