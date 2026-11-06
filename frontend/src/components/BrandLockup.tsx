import { BRAND } from "@/brand";

import { BuildoraMark } from "./BuildoraArt";
import styles from "./BrandLockup.module.css";

/**
 * The product lockup: the logo tile, "Duolink" over "Buildora" over "Construction ERP".
 * `size` picks the sidebar (sm) or the sign-in page (lg); `sub` replaces the descriptor line
 * (the Duolink admin says "Admin").
 */
export function BrandLockup({
  size = "sm",
  sub = BRAND.descriptor,
  tone = "onNavy",
}: {
  size?: "sm" | "lg";
  sub?: string;
  /** `onNavy` is white text (sidebar); `onLight` is navy text (sign-in). */
  tone?: "onNavy" | "onLight";
}) {
  return (
    <span className={styles.lockup} data-size={size} data-tone={tone}>
      <BuildoraMark className={styles.mark} />
      <span className={styles.text}>
        <span className={styles.maker}>{BRAND.maker}</span>
        <span className={styles.product}>{BRAND.product}</span>
        <span className={styles.sub}>{sub}</span>
      </span>
    </span>
  );
}
