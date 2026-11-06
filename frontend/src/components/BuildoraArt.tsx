import styles from "./BuildoraArt.module.css";

/**
 * Decorative art for the Buildora look (docs/UI_BUILDORA_PLAN.md, D14): self-drawn SVG, so it is
 * bundled (works offline), follows the theme through CSS variables and is hidden from screen
 * readers. Duolink's final illustrations replace the drawings in this file only.
 */

/** The logo tile: an orange rounded square with a white bar-chart building. */
export function BuildoraMark({ className }: { className?: string | undefined }) {
  return (
    <svg
      className={`${styles.mark} ${className ?? ""}`}
      viewBox="0 0 48 48"
      aria-hidden="true"
      focusable="false"
    >
      <rect width="48" height="48" rx="12" className={styles.markTile} />
      <g className={styles.markBars}>
        <rect x="11" y="24" width="6" height="14" rx="1.5" />
        <rect x="21" y="12" width="6" height="26" rx="1.5" />
        <rect x="31" y="19" width="6" height="19" rx="1.5" />
      </g>
    </svg>
  );
}

/** A tower crane beside a building going up. `tone` picks line-art colours for the surface. */
function Scene({ id }: { id: string }) {
  return (
    <g className={styles.scene} data-scene={id}>
      {/* building */}
      <g className={styles.building}>
        <rect x="190" y="110" width="150" height="90" />
        <path d="M190 135h150M190 160h150M190 185h150M220 110v90M255 110v90M290 110v90M325 110v90" />
        <path d="M200 110v-26M230 110v-40M265 110v-16M300 110v-32M330 110v-20" />
      </g>
      {/* crane */}
      <g className={styles.crane}>
        <path d="M90 200V28M104 200V28M90 52h14M90 80h14M90 108h14M90 136h14M90 164h14" />
        <path d="M30 28h210M30 28l60-22 14 22M240 28l-136 0" />
        <path d="M60 28v40M60 68h-8v10h16V68h-8" />
        <path d="M220 28v50" />
        <rect x="214" y="78" width="12" height="10" className={styles.hook} />
        <rect x="20" y="22" width="14" height="14" className={styles.counterweight} />
      </g>
    </g>
  );
}

/** Header art, top-right of every screen. */
export function HeaderArt() {
  return (
    <svg
      className={styles.headerArt}
      viewBox="0 0 360 210"
      aria-hidden="true"
      focusable="false"
      preserveAspectRatio="xMaxYMin meet"
    >
      <Scene id="header" />
    </svg>
  );
}

/** Sidebar foot: line-art over an orange wave. */
export function SidebarArt() {
  return (
    <svg
      className={styles.sidebarArt}
      viewBox="0 0 360 210"
      aria-hidden="true"
      focusable="false"
      preserveAspectRatio="xMidYMax meet"
    >
      <Scene id="sidebar" />
      <path d="M0 196C70 160 150 150 240 176S330 196 360 180V210H0Z" className={styles.wave} />
    </svg>
  );
}

/** Sign-in art, bottom-left of the page. */
export function SignInArt() {
  return (
    <svg
      className={styles.signInArt}
      viewBox="0 0 360 210"
      aria-hidden="true"
      focusable="false"
      preserveAspectRatio="xMinYMax meet"
    >
      <Scene id="signin" />
    </svg>
  );
}

/** The orange waves in the corners of the sign-in page. */
export function Waves() {
  return (
    <svg
      className={styles.waves}
      viewBox="0 0 1600 900"
      aria-hidden="true"
      focusable="false"
      preserveAspectRatio="none"
    >
      <path d="M0 0H520C400 40 300 120 180 150S60 200 0 230Z" className={styles.waveSoft} />
      <path
        d="M0 900V850C300 880 700 900 1100 860S1500 760 1600 760V900Z"
        className={styles.waveSolid}
      />
      <path
        d="M1600 900V700C1500 760 1350 830 1150 880L1100 900Z"
        className={styles.waveSolidDeep}
      />
    </svg>
  );
}
