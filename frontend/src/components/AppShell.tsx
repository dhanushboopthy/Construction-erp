import { Bell } from "lucide-react";
import { useRef } from "react";
import { NavLink, Outlet, useMatch } from "react-router";

import { useTenant } from "@/api/tenant";
import { useAuth } from "@/auth/AuthContext";
import {
  READ_ONLY_REASON,
  ReadOnlyContext,
  ReadOnlyReasonContext,
  SUPPORT_READ_ONLY_REASON,
} from "@/auth/ReadOnlyContext";
import { BRAND } from "@/brand";
import { useAlerts } from "@/hooks/useAlerts";
import { modulesFor, type ModuleLink } from "@/modules";
import { ForcedUpdateWatch } from "@/pwa/AppUpdates";
import { goId } from "@/shortcuts/registry";
import { useComboFor } from "@/shortcuts/ShortcutsContext";
import { SupportBanner } from "@/supportAccess/SupportBanner";

import styles from "./AppShell.module.css";
import { BrandLockup } from "./BrandLockup";
import { SidebarArt } from "./BuildoraArt";
import { iconFor } from "./moduleIcons";
import { SubscriptionBanner } from "./SubscriptionBanner";
import { TopBar } from "./TopBar";
import { usePopover } from "./usePopover";

function NavItem({ module: m }: { module: ModuleLink }) {
  const Icon = iconFor(m.path);
  // The user's own shortcut for this screen, else the default ("Alt+2").
  const combo = useComboFor(goId(m.path)) ?? `Alt+${m.shortcut.toUpperCase()}`;
  const spoken = combo.replaceAll("+", " ");
  // Same test NavLink uses for its active class; the orange pill is a documented contrast exception.
  const active = useMatch({ path: m.path, end: m.path === "/" }) !== null;
  return (
    <li>
      <NavLink
        to={m.path}
        end={m.path === "/"}
        data-brand-orange={active ? "" : undefined}
        title={`${m.navLabel ?? m.label} (${spoken})`}
        className={({ isActive }) => (isActive ? styles.active : undefined)}
      >
        <Icon className={styles.icon} size={20} strokeWidth={1.9} aria-hidden="true" />
        <span className={styles.label}>{m.navLabel ?? m.label}</span>
        <kbd className={styles.kbd} aria-label={spoken}>
          {spoken}
        </kbd>
      </NavLink>
    </li>
  );
}

export function AppShell() {
  const { user, signOut, support, exitSupport } = useAuth();
  const modules = user ? modulesFor(user.role) : [];
  const tenant = useTenant();
  const alertsNav = useRef<HTMLButtonElement>(null);
  const alertsMenu = usePopover([alertsNav]);
  const alerts = useAlerts(alertsMenu.open);
  if (!user) return null;

  const where = user.locations.map((l) => `${l.code} · ${l.name}`).join(", ") || "All locations";
  const main = modules.filter((m) => m.path !== "/settings");
  const settings = modules.find((m) => m.path === "/settings");
  // The sidebar carries the product; the company's own name is in the account menu (D2).
  const companyName = tenant.data?.name;

  return (
    <div className={styles.shell}>
      <ForcedUpdateWatch />
      <aside className={styles.sidebar} aria-label="Modules">
        <div className={styles.brand}>
          <BrandLockup />
        </div>
        <nav className={styles.navArea} aria-label="Modules">
          <ul className={styles.nav}>
            {main.map((m) => (
              <NavItem key={m.path} module={m} />
            ))}
            <li>
              <button
                ref={alertsNav}
                type="button"
                className={styles.navButton}
                title="Alerts"
                aria-haspopup="dialog"
                aria-expanded={alertsMenu.open}
                onClick={alertsMenu.toggle}
              >
                <Bell className={styles.icon} size={20} strokeWidth={1.9} aria-hidden="true" />
                <span className={styles.label}>Alerts</span>
                {alerts.count > 0 ? (
                  <>
                    <span className={styles.badge} aria-hidden="true">
                      {alerts.count}
                    </span>
                    <span className={styles.srOnly}>
                      {alerts.count === 1 ? "1 alert" : `${alerts.count} alerts`}
                    </span>
                  </>
                ) : null}
              </button>
            </li>
          </ul>
          {settings ? (
            <ul className={`${styles.nav} ${styles.navFooter}`}>
              <NavItem module={settings} />
            </ul>
          ) : null}
        </nav>
        <div className={styles.foot}>
          <SidebarArt />
          <p className={styles.tagline}>
            {BRAND.tagline[0]}
            <br />
            {BRAND.tagline[1]}
          </p>
        </div>
      </aside>
      <div className={styles.main}>
        <SupportBanner />
        <TopBar
          user={user}
          companyName={companyName}
          where={where}
          onSignOut={() => void (support ? exitSupport() : signOut())}
          alerts={alerts}
          alertsMenu={alertsMenu}
        />
        <SubscriptionBanner tenant={tenant.data} />
        <main className={styles.content}>
          <ReadOnlyContext value={support !== null || tenant.data?.access_state === "read_only"}>
            <ReadOnlyReasonContext value={support ? SUPPORT_READ_ONLY_REASON : READ_ONLY_REASON}>
              <Outlet />
            </ReadOnlyReasonContext>
          </ReadOnlyContext>
        </main>
      </div>
    </div>
  );
}
