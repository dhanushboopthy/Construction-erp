import { Boxes, Eye, EyeOff, HardHat, Lock, LogIn, Receipt, User, ChartColumn } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Navigate, useLocation, useNavigate } from "react-router";

import { adminApi } from "@/admin/client";
import { ApiError, json } from "@/api/client";
import { useTenant } from "@/api/tenant";
import { useAuth } from "@/auth/AuthContext";
import { BRAND } from "@/brand";
import { BrandLockup } from "@/components/BrandLockup";
import { BrandMark } from "@/components/BrandMark";
import { SignInArt, Waves } from "@/components/BuildoraArt";
import { ThemeToggle } from "@/components/ThemeToggle";

import styles from "./LoginPage.module.css";

/** Answers of GET /tenant that mean nobody can sign in at this address (ADR 0011). */
const CLOSED = new Set(["TENANT_NOT_FOUND", "TENANT_SUSPENDED", "TENANT_CANCELLED"]);

const FEATURES = [
  { label: "Inventory", icon: Boxes },
  { label: "Sales & Billing", icon: Receipt },
  { label: "Projects", icon: HardHat },
  { label: "Reports", icon: ChartColumn },
] as const;

export function LoginPage() {
  const { user, signIn } = useAuth();
  const tenant = useTenant();
  const closed =
    tenant.error instanceof ApiError && CLOSED.has(tenant.error.body.code)
      ? tenant.error.message
      : null;
  const navigate = useNavigate();
  const location = useLocation();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [forgot, setForgot] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const state = location.state as { from?: string; changed?: boolean } | null;
  const from = state?.from ?? "/";
  if (user) return <Navigate to={from} replace />;

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      // A company username never has an "@" (letters, digits and . _ - only), so an email is a
      // Duolink admin: sign in to the admin API and open the console (ADMIN_ON_MAIN_HOST).
      if (username.includes("@")) {
        await adminApi("/auth/login", {
          method: "POST",
          body: json({ email: username.trim(), password }),
        });
        // The admin's refresh cookie is set; the console starts from it on a fresh page load.
        window.location.assign("/admin");
        return;
      }
      await signIn(username, password);
      void navigate(from, { replace: true });
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Cannot reach the server. Check the network.",
      );
    } finally {
      setBusy(false);
    }
  }

  // Whose company this is comes from the API, before anyone has signed in. If it cannot be read
  // the page still works and says only the product name.
  const name = tenant.data?.name;

  return (
    <main className={styles.page}>
      <Waves />
      <header className={styles.top}>
        <span className={styles.maker}>
          <span className={styles.makerTile} aria-hidden="true">
            D
          </span>
          <span className={styles.makerText}>
            <strong>{BRAND.maker}</strong>
            <small>Technologies</small>
          </span>
        </span>
        <ThemeToggle className={styles.themeCorner} />
      </header>
      <section className={styles.promo} aria-label={`About ${BRAND.product}`}>
        <BrandLockup size="lg" tone="onLight" sub={BRAND.descriptor} />
        <h2 className={styles.headline}>
          Construction Materials Management,
          <span className={styles.accent}> Simplified.</span>
        </h2>
        <p className={styles.lead}>Bill fast. Track inventory. Manage projects. Close on time.</p>
        <ul className={styles.features}>
          {FEATURES.map(({ label, icon: Icon }) => (
            <li key={label}>
              <span className={styles.featureTile} aria-hidden="true">
                <Icon size={28} strokeWidth={1.6} />
              </span>
              {label}
            </li>
          ))}
        </ul>
      </section>
      <SignInArt />
      <div className={styles.formSide}>
        <form
          className={styles.card}
          onSubmit={(e) => void onSubmit(e)}
          aria-describedby="login-error"
        >
          <h1 className={styles.title}>
            Sign in to <span className={styles.accent}>{BRAND.product}</span>
          </h1>
          <div className={styles.company}>
            <BrandMark name={name} logoUrl={tenant.data?.logo_url} className={styles.companyTile} />
            <p className={styles.subtitle}>{name ?? BRAND.descriptor}</p>
          </div>
          <label className={styles.field}>
            <span className={styles.fieldLabel}>
              <User size={16} aria-hidden="true" /> Username
            </span>
            <span className={styles.control}>
              <User size={18} aria-hidden="true" className={styles.controlIcon} />
              <input
                autoFocus
                autoComplete="username"
                placeholder="Enter your username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                disabled={closed !== null}
                required
              />
            </span>
          </label>
          <label className={styles.field}>
            <span className={styles.fieldLabel}>
              <Lock size={16} aria-hidden="true" /> Password
            </span>
            <span className={styles.control}>
              <Lock size={18} aria-hidden="true" className={styles.controlIcon} />
              <input
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={closed !== null}
                required
              />
              <button
                type="button"
                className={styles.reveal}
                aria-label={showPassword ? "Hide password" : "Show password"}
                aria-pressed={showPassword}
                onClick={() => setShowPassword((v) => !v)}
              >
                {showPassword ? (
                  <EyeOff size={18} aria-hidden="true" />
                ) : (
                  <Eye size={18} aria-hidden="true" />
                )}
              </button>
            </span>
          </label>
          <p className={styles.forgotRow}>
            <button
              type="button"
              className={styles.forgot}
              aria-expanded={forgot}
              onClick={() => setForgot((v) => !v)}
            >
              Forgot password?
            </button>
          </p>
          {forgot ? (
            <p role="note" className={styles.note}>
              Ask the shop owner to reset it in Settings › Users. The owner can contact Duolink
              support.
            </p>
          ) : null}
          {state?.changed ? (
            <p role="status" className={styles.note}>
              Password changed. Sign in with the new one.
            </p>
          ) : null}
          <p id="login-error" role="alert" className={styles.error}>
            {closed ?? error}
          </p>
          <button
            type="submit"
            className={styles.submit}
            data-brand-orange=""
            disabled={busy || closed !== null}
            aria-busy={busy}
          >
            <LogIn size={20} aria-hidden="true" />
            {busy ? "Signing in…" : "Sign in"}
          </button>
          <p className={styles.product}>
            A product of <strong>{BRAND.makerFull}</strong>
          </p>
        </form>
      </div>
    </main>
  );
}
