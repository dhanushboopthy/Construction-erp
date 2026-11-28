# Construction Materials ERP: Build Spec

**Version 1.1 (2026-10-09).** Source of truth for business rules, data model and behaviour.
Version 1.0 was the Claude Doc written with the owner interview; 1.1 adds the gap fixes
`G1`–`G27` from [GAP_ANALYSIS.md](GAP_ANALYSIS.md). When a rule changes, edit this file first,
then the code.

Related: [ROADMAP.md](ROADMAP.md) (milestones and status) · [ARCHITECTURE.md](ARCHITECTURE.md) ·
[API.md](API.md) · [DESIGN.md](DESIGN.md) · [GLOSSARY.md](GLOSSARY.md)

---

## 1. Overview

A web ERP for a new construction-materials business that bills on paper today: **two shops and
one godown**. Version 1 serves this single client and must go live fast. Since Milestone 15 the
same server can host many companies (Duolink SaaS): each company has its own subdomain, and its
rows are kept apart by `tenant_id` and PostgreSQL row-level security (ADR 0011).

**Products:** TMT bars, MS square pipe, round pipe, cement, binding wire, angles and channels.

**What v1 must do**

- Purchase entry that computes the true landed cost of every item.
- Live stock per location with its value, and a check that catches weight shortages.
- GST billing, with a separate bill and statement per customer site.
- Credit control for a few approved daily customers (default limit ₹10,000, 7 days).
- Drop-ship sales: material goes from the supplier straight to the customer's site.
- About 50 e-way bills a day, a daily closing report per shop, GSTR-1 and 3B data for the accountant.
- The owner sees cost, margin and profit; counter staff do not.


## 2. Users and roles

| Capability | Owner | Counter staff | Accountant |
| --- | --- | --- | --- |
| See selling price and stock availability | Yes | Yes | Yes |
| Create sales invoice | Yes | Own shop | No |
| Enter purchase | Yes | Own shop | No |
| See cost, margin, profit | Yes | **No** | No |
| Set rates, margins, customer rates | Yes | No | No |
| Discount, sell below cost, override credit | Yes | No (asks owner, G18) | No |
| Approve returns after 2 days | Yes | No | No |
| Record payments | Yes | Own shop | No |
| Daily closing | All shops | Own shop | View |
| Supplier payables, advances, schemes | Yes | No | View |
| GST exports and reports | Yes | No | Yes |
| Users, settings, audit log | Yes | No | No |

Permissions are enforced in the API (`app/api/deps.py`), not only hidden in screens. Cost,
margin and profit fields are removed from responses for non-owners (`Principal.sees_cost`).

## 3. Business rules

Each rule becomes at least one automated test. "Setting" means the value lives in
`shop_settings` or on the party/item record, never in code.

| ID | Rule | Where it lives |
| --- | --- | --- |
| B1 | Landed cost per base unit = (billed qty × rate + charges) ÷ **received** qty. Charges: unloading (from ₹250/ton), loading, weighbridge (₹150/weighing), transport rent, commission, others. GST is **excluded** unless `include_gst_in_cost` (G1). | `domain/landed_cost.py` |
| B2 | Each charge attaches to one purchase line (items arrive separately). Basis: per ton, per base unit (e.g. per bag), per trip, or flat. | `domain/landed_cost.py` |
| B3 | Selling rate = active customer-specific rate, else the latest daily market rate on or before the bill date. No rate → the line is blocked. Margin (₹1,000–1,500/ton, ₹1–1.5/kg) is owner-only, per item; the rate screen suggests cost + margin. | `domain/pricing.py` |
| B4 | Counter staff cannot see cost, margin or profit, and cannot change rates or discounts. | API layer |
| B5 | Selling below landed cost needs owner approval. Selling below cost + minimum margin warns the owner. | `domain/pricing.py` |
| B6 | Suppliers are mostly paid in advance. Advances sit on the supplier ledger, are adjusted against bills, and any excess carries forward. Some purchases are credit on delivery, with a due date. | M4, M7 |
| B7 | Payment modes: cash, UPI, bank transfer. No cheques. Cash receipts are capped by income-tax law (G14). | `domain/compliance.py` |
| B8 | Credit only for approved customers. Default limit ₹10,000 and 7 days (settings, editable per customer). Due date = invoice date + credit days. A credit sale is blocked (owner can override) when outstanding + unpaid part of the bill > limit, or any unpaid invoice is overdue. | `domain/credit.py` |
| B9 | A customer has several sites. Each invoice belongs to one site. Separate bill and statement per site, plus a combined customer statement. | M2, M7 |
| B10 | A sale line is fulfilled from shop stock, godown stock, or direct from supplier (drop-ship). Direct lines move no stock. Profit = sale − purchase − freight. | M9 |
| B11 | A customer return within 2 days (setting) goes back to stock at the original cost, with an automatic credit note. After that, owner approval. | `domain/compliance.py` |
| B12 | Each shop has its own staff, cash drawer and daily closing. The owner sees a combined view. After closing, that shop-day is locked (G17). | M12 |
| B13 | Stock cannot go negative at a location, except direct-from-supplier lines. | `domain/stock_valuation.py` |
| B14 | Billed vs weighbridge weight (purchases) and billed vs slip weight (sales): variance above `weight_variance_pct` (default 0.50%, G20) flags the document and needs a note. | `domain/weight_check.py` |
| B15 | Supplier target schemes: volume target per period; progress updates on each purchase; alert at 80%; rebate recorded as a supplier credit note when earned. | M11 |
| B16 | Issued documents are never deleted or edited in place. Numbers are gapless per location, document type and financial year (April–March), at most 16 characters (G4). Corrections use credit or debit notes. Every change is audit-logged. Exception (owner, 2026-11-28): the owner may edit or delete a purchase; the ledgers get reversing rows (Milestone 4 notes). | `services/numbering.py`, `services/audit.py` |
| B17 | Weighbridge slips and delivery proof are attached to purchases, sales and trips. | M11 |
| B18 | Transport is by hired vehicles today. Freight is payable to the vehicle owner. Vehicles carry an `is_own` flag for the future. | M9 |

| B19 | Projects. A project is a customer's job at one of their sites, with a contract value, a start date and an optional end date. **Progress** = value billed to that site ÷ contract value, as a percentage (it can pass 100). **Billed** = taxable value of the bills to the site, less the credit notes issued on them; GST is not counted. **Status** is worked out, never typed, except On Hold and Completed, which the owner or accountant sets: Completed beats On Hold, which beats At Risk (the day after the end date has passed, or more billed than the contract); otherwise In Progress. Contract value, billed value and progress are for owner and accountant only; counter staff get 403 on every project route and no menu item. A project's customer and site are chosen once and kept. **Proposed by Duolink from the Buildora mock-ups; the owner has not yet confirmed these rules** (see GAP_ANALYSIS). | `domain/projects.py`, `services/projects.py` |

Gap-fix rules added in 1.1 (details and status in GAP_ANALYSIS.md): G1 GST out of cost ·
G2 rates exclusive of GST by default · G3 rounding · G4 16-character numbers · G5 place of
supply · G6 company-wide average cost · G7 theoretical weight per piece · G8 brands ·
G9 purchase returns and debit notes · G10 discounts · G12 e-invoicing readiness ·
G13 e-way thresholds and ship-to GSTIN · G14 cash limits · G15 72-month retention ·
G17 day lock · G18 owner approvals · G19 idempotency.

## 4. Data model

Every table: `id`, `tenant_id` (a foreign key to `tenant`, no default: set from the session),
`created_at`, `updated_at`, `created_by`, `updated_by` (where it is a business record).

**Built (Milestone 15):** `tenant` (slug = subdomain, name, status trial / active / suspended /
cancelled, plan trial / basic / pro, trial end, user and location limits, suspension reason).
Every table with `tenant_id` has row-level security, policy `tenant_isolation`. `user_location`
takes its user's company in a trigger. Public `GET /api/v1/tenant` returns the company of the
address for the sign-in page.

**Built (Milestone 16, ADR 0012):** `platform_admin`, `platform_session` and `platform_audit_log`
(append-only) for Duolink's own staff. Plans limit active users and active shops and godowns
(trial 5 / 2 for 14 days, basic 10 / 3, pro 50 / 10; a company may have its own limit). Beyond a
limit the API answers 409 `PLAN_USER_LIMIT` / `PLAN_LOCATION_LIMIT`. An ended trial never locks a
company out. A suspended company cannot sign in, and its sessions end. Money `NUMERIC(14,2)`, quantity `NUMERIC(14,3)`,
unit cost `NUMERIC(14,4)`. Stock, balances and average cost are **derived from ledgers**, never
stored as editable numbers. Enums are `VARCHAR` + `CHECK`.

**Built (Milestone 17, ADR 0013):** Duolink staff have a role. `platform_admin.role` is
`super_admin` or `support` (default `support`; migration 0030 made every existing admin a Super
Admin), plus `mobile` and `must_change_password`. `platform_audit_log.target_admin_id` names the
staff member an action was done to (`target_user_id` stays for company users).

- **Roles.** Support reads every admin screen. Every write in `/api/v1/admin` (company create,
  update, suspend, reactivate; user deactivate, activate, unlock, reset password, sign out; all
  staff changes) needs `SuperAdminOnly` and answers 403 `PERMISSION_DENIED` to Support. The
  access token carries the role for display; the server reads it from the database on each
  request, so a demotion applies at once. Staff can read the staff list; only a Super Admin
  changes it.
- **Staff** (`/admin/staff`, Staff page): create (name, email, mobile, a temporary password, role;
  default Support), edit name, mobile, role and active, reset password, unlock, sign out
  everywhere. Rules in `domain/platform_staff.py`: the last active Super Admin cannot be demoted
  or deactivated (409 `LAST_SUPER_ADMIN`), nobody demotes or deactivates themselves (409
  `SELF_CHANGE`). They are checked under a row lock on the Super Admins, so two at once cannot
  leave none. Deactivating a member signs them out. An email is unique whatever its case (409
  `EMAIL_TAKEN`).
- **Temporary passwords.** A member created by a Super Admin, or whose password a Super Admin
  reset, has `must_change_password`. Until they change it, every call except `/auth/me`,
  `/auth/change-password` and `/auth/logout` answers 403 `PASSWORD_CHANGE_REQUIRED` and the UI
  shows the change-password screen. Changing it signs the admin out everywhere; the new password
  must differ from the old one (409 `PASSWORD_UNCHANGED`). The first admin made by
  `create_platform_admin` is not forced to change it.
- **Audit.** Each staff change writes a `platform_audit_log` row with the admin, the target and,
  for an edit, the old and new values and the reason. New actions: `staff_create`,
  `staff_update`, `staff_reset_password`, `staff_unlock`, `staff_sign_out` and
  `password_change`. No password is ever put in `details` (a test reads every row).
- **Command.** `python -m app.scripts.create_platform_admin <email> "<name>" [--role
  super_admin|support]`; the default is `super_admin` because it makes the first admin.

**Built (Milestone 18):** Duolink's record of each company, and onboarding in one form.

- **`tenant`** gains `owner_name`, `owner_email`, `owner_mobile`, `city`, `state_code`, internal
  `notes` (Duolink staff only; no company endpoint returns them), `last_activity_at` and
  `cancelled_at` / `cancelled_reason`. `last_activity_at` is written by the company request path
  at most once a minute (one conditional `UPDATE`, which leaves `updated_at` alone).
  `shop_settings` gains optional `pan` and `cin` (validated; a PAN must equal characters 3 to 12 of
  the GSTIN; the PAN printed on a bill is the stored one, else the GSTIN's) and the bill prints the
  CIN under the PAN when there is one. `app_user.must_change_password` is new (see below).
- **Seller details stay in `shop_settings`.** `PATCH /admin/tenants/{id}/seller-details` (Super
  Admin, reason required) merges the change into the company's settings, validates it with the
  same `ShopSettingsUpdate` schema as the company's own form and saves it through
  `services/shop_settings.update_settings` inside `tenant_context`, so rows are stamped with the
  right company. The company's `audit_log` row carries `_actor: "Duolink: <admin name>"` in its
  changes (any `Audited` row written during an admin request does) and `user_id` is empty; the
  platform log gets the old and new values and the reason. In admin answers the GSTIN is called
  `registration_no`, because the money-field test rejects names containing `gst`.
- **Onboarding** (`POST /admin/tenants`, Super Admin) is one transaction: the company and its
  contact record, shop settings with the legal name and GSTIN, the first shop (name, code) and a
  godown (`G1`, or `G2` when the shop is `G1`), the starter data, and the first owner. The plan
  decides the start (`domain/plans.onboarding_terms`): a trial-plan company starts on a trial of
  `trial_days` (1 to 90, 14 if blank) or, with `start_active`, active with no trial; a paid plan
  starts active, and a trial length on a paid plan is refused (409 `TRIAL_ON_PAID_PLAN`,
  `TRIAL_CONFLICT`, `TRIAL_DAYS`). `require_owner_password_change` (default false, as WA) sets
  the owner's `must_change_password`. The answer carries `sign_in_url`.
- **Temporary passwords, company side.** A user with `must_change_password` can call only
  `/auth/me`, `/auth/change-password` and `/auth/logout`; everything else answers 403
  `PASSWORD_CHANGE_REQUIRED`, and the UI shows "Choose a new password". The new password must
  differ from the temporary one (409 `PASSWORD_UNCHANGED`); changing it clears the flag and ends
  every session. M19 builds the Duolink-side reset on this flag.
- **List and page.** `GET /admin/tenants` searches name, code, owner name and email, and GSTIN;
  filters `status`, `plan`, `trial` (running, ending, ended, none) and `expiring` (a trial ending
  within 30 days; subscription expiry joins this in M21); sorts by name, created, last activity or
  users (`order=asc|desc`, nulls last); pages with `limit` and `offset`. `GET .../usage` returns
  counts only. The company page's tabs (Overview, Users, Subscription, Usage, Activity) come from
  one list, `admin/companyTabs.tsx`, so a later milestone adds its tab there.
- **Status.** `domain/tenancy.status_after` holds the transitions. Suspend works from trial and
  active only (a closed company answers 409 `ALREADY_CANCELLED`). **Cancel** (`POST
  /admin/tenants/{id}/cancel`, reason required) ends every session and blocks sign-in with 403
  `TENANT_CANCELLED`; nothing is deleted. Reactivating a cancelled company needs a reason (409
  `REASON_REQUIRED`) and returns a trial-plan company to `trial`, any other to `active`.
- **Logo.** `POST` and `DELETE /admin/tenants/{id}/logo` run `services/tenant_logo` (the same PNG
  and SVG checks as the owner's upload) in the company's context. The admin never displays it.
- **Audit.** New platform actions: `tenant_cancel`, `tenant_seller_update`, `tenant_logo_set`,
  `tenant_logo_remove`. Every M18 write is Super Admin only; Support can read every tab.

**Built (M19: user support tools, migration 0032):** Support can fix a locked-out or wrongly set up
user without the owner. Every action works in the user's own company and is written twice: to the
platform log (admin, company, target, reason, request id) and, as "Duolink: <admin>", to the
company's own audit log. No password, token or key is ever put in either.

- **Directory.** `GET /admin/users` searches username, full name and company (name or code), and
  filters by `tenant_id`, `role`, `active`, `locked` and `never_signed_in` (each `true` or
  `false`), and pages with `limit` and `offset` (order: company, then username). It replaces M16's
  single `state` filter. Removed accounts are hidden unless `include_removed=true`.
- **Edit** (`PATCH /admin/users/{id}`, Super Admin, `reason` required): full name, mobile and
  username (lowercase, unique within the company, 409 `USERNAME_TAKEN`). A role change goes
  through `services/users.update_user`, so "at least one active owner" (409 `LAST_OWNER`) and "a
  counter user needs a shop" (409 `COUNTER_NEEDS_LOCATION`) still hold; a refused change leaves
  nothing behind. `app_user.mobile` is new, and optional.
- **Reset password** sets `must_change_password` (added in M18), so the user may only change the
  temporary password before anything else (403 `PASSWORD_CHANGE_REQUIRED`, 409
  `PASSWORD_UNCHANGED`). The reset ends every session and clears a lockout. The temporary
  password is returned once and is never stored in clear or logged.
- **Sessions.** `GET /admin/users/{id}/sessions` (any admin) lists the live sessions: `device`
  (from the User-Agent, `domain/user_support.device_label`), `ip`, `signed_in_at`, `last_used_at`.
  A refresh makes a new `auth_session` row, so `created_at` is the last use and the new
  `signed_in_at` carries the first sign-in forward. `DELETE .../sessions/{session_id}` (Super
  Admin) ends one; its access token runs out within minutes, like any sign-out. A refresh with a
  token that was ended by a sign-out or by support now answers 401 and leaves the user's other
  sessions alone; only a token that was already rotated still ends all of them (theft guard).
- **Remove access** (`POST /admin/users/{id}/remove {confirm_username, reason}`, Super Admin).
  A user row is never deleted, because `ActorMixin` columns on every document point to it. The
  account is made inactive, every session ends and `app_user.removed_at` is set. It needs the
  username typed exactly (case-sensitive; 409 `CONFIRMATION_MISMATCH`) and the last active owner
  cannot be removed (409 `LAST_OWNER`). A removed account is hidden from the company's own user
  list (`GET /users?include_removed=true` shows it) and from the admin directory by default, and
  nothing changes it any more: activate, reactivate by the owner, edit and reset answer 409
  `USER_REMOVED`. Its username stays taken. Reviving a removed account is not built.
- **Audit.** New platform actions `user_update`, `user_session_revoke`, `user_remove`; the existing
  user actions now also write the company's own log (`support_action` in `changes`, for the
  actions that change no audited column: unlock, sign out, session revoke, reset, remove).
- **Rules** (`domain/user_support.py`, 100% covered): the typed confirmation, the last-owner
  check for a removal, the removed-account guard, whether a session is live, the device label.

**Built (M20: plans and pricing catalogue, migration 0033):** what Duolink sells is data it edits,
not code. Plans and their prices are Duolink's own records (platform-only tables, no `tenant_id`,
no row-level security; the exclusion is listed in `test_tenancy.py`).

- **Tables.** `platform_plan` (`code` unique upper snake case, `name`, short and long description,
  `max_users`, `max_locations`, `features` JSONB list of codes, `is_active`, `is_popular`,
  `sort_order`) and `platform_plan_price` (`duration_value`, `duration_unit` day|month|year,
  `price NUMERIC(12,2)`, `currency` always `INR`, `is_active`, `sort_order`; one row per duration).
  A partial unique index allows one popular plan.
- **Migration.** Seeds TRIAL (5 users, 2 locations), BASIC (10, 3) and PRO (50, 10), the limits the
  old `domain/plans.PLANS` held, so no company's limits change. Each seeded plan has one price of
  `0.00` as a placeholder for Duolink to edit; nothing charges anyone before M21. `tenant.plan`
  (enum) becomes `tenant.plan_id` (FK), mapped by code. `tenant.max_users` and
  `tenant.max_locations` stay as the company's own limit. The downgrade restores the old names;
  a plan added since maps to `basic`.
- **Domain** (`domain/plans.py`, `domain/plan_features.py`, 100% covered). `limits_for` takes the
  plan's `PlanLimits` plus the company's overrides. New: `check_plan_code`, `check_limits`,
  `check_features`, `check_prices` (1 to 6, a whole positive duration in days, months or years, an
  amount of at most two decimals between 0 and 9999999999.99, no two with the same duration, no
  float), `copy_code`, `check_deletable`, `check_assignable`. The feature catalogue is code:
  `EWAY_BILL`, `GST_EXPORTS`, `TALLY_EXPORT`, `MULTI_SHOP`, `ATTACHMENTS`. Features are listed on
  the plan card only; nothing is gated by them yet.
- **API** (`/admin/billing/plans`, the only admin paths allowed to carry a price). List and read:
  any admin. Create, update, duplicate, archive and delete: Super Admin. The plan code in company
  answers is the plan's `code` (`TRIAL`, `PRO`), with `plan_id` and `plan_name`; requests accept
  the code in any case.
- **Rules.** A plan in use cannot be deleted (409 `PLAN_IN_USE`); deletion also needs `DELETE`
  typed (409 `CONFIRMATION_MISMATCH`). Archiving hides a plan from the onboarding picker and from
  "change plan", and clears its popular flag; companies on it keep it. A company cannot be
  given an archived plan (409 `PLAN_INACTIVE`). Making a plan popular clears it on the one that had
  it; an archived plan cannot be popular. Lowering a plan's limit deactivates nobody; the next add
  answers 409 `PLAN_USER_LIMIT` or `PLAN_LOCATION_LIMIT`. A company's own limit still beats its
  plan's. `TRIAL` is the one plan that starts a company on a trial.
- **Money.** Prices are `Decimal` in and out, as text (`"999.90"`); a JSON number with a fraction is
  refused (422). `test_no_admin_answer_carries_money` now holds an explicit list of billing paths
  that may carry a price; every other admin path must still be free of money-like names.
- **Audit.** New platform actions `plan_create`, `plan_update` (with the old and new values),
  `plan_duplicate`, `plan_archive`, `plan_delete`.

**Built (M21: subscriptions, manual renewals, revenue, read-only on expiry, migration 0034):**
every company has one subscription with an end date. Duolink records a renewal by hand when a
company pays, sees its own revenue, and a lapsed company can read its books but not write.

- **Scope note.** A `subscription_payment` row is Duolink's receipt record of money received. The
  GST tax invoice for the subscription itself is raised in Duolink's own books, outside this ERP.
- **Tables** (both company-owned: `tenant_id`, row-level security, `tenant_isolation` policy).
  - `subscription`: one per company (`tenant_id` unique), `plan_id`, `duration_value`,
    `duration_unit`, `price NUMERIC(12,2)` (the plan price it was bought at; null for a trial or a
    custom-days renewal), `status` (`trial`, `active`, `cancelled`), `starts_at`, `expires_at`,
    `needs_review`, `cancelled_at`, `cancel_reason`.
  - `subscription_payment`: `subscription_id`, `plan_id`, `amount NUMERIC(12,2)` (negative on a
    reversal), `method` (cash, bank, upi, cheque, razorpay), `reference`, `notes`, `paid_at`,
    `period_starts_at`, `period_ends_at`, `reverses_id` (set on a reversal), `recorded_by_admin_id`.
    It is **append-only**: the `forbid_ledger_change` trigger refuses UPDATE and DELETE. A mistaken
    payment is corrected with a negative reversal row that points at it.
- **Migration.** One subscription is created for each existing company. A trial gets
  `expires_at = trial_ends_at` (so a trial that had already ended is read-only from the day the
  migration runs). Every other company, suspended or closed ones included, gets an `active`
  subscription with an expiry one year out and `needs_review = true`, for Duolink to confirm by
  recording its first renewal (a renewal clears the flag). A company added by Duolink as "Active,
  no trial" has no end date and is flagged the same way; with no end date it is never read-only
  until a renewal gives it one.
- **Stored status and the expired state.** The stored status is only `trial`, `active` or
  `cancelled`. "Expired" is worked out from `expires_at` on every request, so nothing has to run at
  midnight and a renewal applies on the next request.
- **Renewal rules** (`domain/subscriptions.py`, unit tested with worked dates).
  - Paying during a trial starts the paid period today; the unused trial days are not carried over.
  - Renewing early adds the time on top of the current expiry.
  - Renewing after the expiry (or after a cancellation) starts today.
  - Months clamp the day: 31 Jan + 1 month = 28 Feb (29 in a leap year). A year is 12 months.
  - A renewal is a plan price option or a custom number of days (exactly one of the two). The
    amount received is recorded as typed and may differ from the list price.
- **Access states.** `full`; `read_only` (a paid subscription past its expiry, or a trial that has
  ended with no payment, or a cancelled subscription); `blocked` (company suspended or closed:
  unchanged, every call answers 403). Days left is negative once ended. The banner shows from 7
  days before the end.
- **Read-only.** In `get_tenant`, any non-GET request from a `read_only` company answers 403
  `SUBSCRIPTION_EXPIRED`. Reads, reports, GST exports, Tally export and PDF downloads keep working.
  The exceptions, listed in one place (`services/subscription_access.py`) and tested: sign-in,
  refresh and logout; changing one's own password. Every PDF and export is a GET today, so none
  needs an entry; a future POST export must be added to the list. Later milestones add the renewal
  endpoints (M30) and raising a support ticket (M22).
- **Decisions.** A cancelled subscription makes the company read-only, not blocked (cancelling is a
  Duolink decision about billing; closing the company is the separate block). Reversing a payment
  nets the revenue to zero but does not shorten the expiry: Duolink moves the date by recording a
  correct renewal, or for a trial by moving the trial end on the company's page. A payment cannot be edited or
  deleted.
- **Revenue is Duolink's, and stays out of the company.** Revenue figures appear only under
  `/api/v1/admin/billing/*`. Company screens and company answers carry the dates and the access
  state only, never an amount. Revenue is the sum of payments by `paid_at`, reversals included
  (net). The financial year runs April to March.
- **Audit.** New platform actions `subscription_renew`, `subscription_cancel`, `payment_reverse`.
- **Dashboard.** Companies by status, active subscriptions, revenue this month and this financial
  year, new companies and renewals this month, subscriptions expiring in 30 days, a 12-month trend
  of revenue and sign-ups, companies per plan, and the next expiries.

**Built (M30: Razorpay online renewal, migration 0043):** a company owner renews Duolink online
and the payment lands as a subscription payment by itself. It is off unless Duolink configures it.

- **Configuration.** `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` switch it on (both needed);
  `RAZORPAY_WEBHOOK_SECRET` is optional and switches the webhook on. All three are `SecretStr`
  settings from the environment, never stored in code or the database and never in an answer
  (the key id, which Razorpay Checkout needs in the browser, is the only part sent out, and only
  to the signed-in owner when an order is made). `RAZORPAY_PROVIDER=live` (default) calls
  Razorpay's Orders API; `fake` is a pretend gateway for development and tests and is refused in
  production. Without keys, `GET /subscription` says `online_renewal: false` and the page says
  "Contact Duolink to renew", as in M21; the writes answer 409 `ONLINE_RENEWAL_OFF`.
- **Table.** `subscription_order` (company-owned: `tenant_id`, row-level security, `tenant_isolation`
  and `platform_admin` policies; audited): the plan, price option, duration and `amount` copied
  from the plan price when the order is made, `razorpay_order_id` (unique), `status` (`created`,
  `paid`), the Razorpay payment id, the `subscription_payment` it made, `paid_via` (`checkout` or
  `webhook`) and who asked.
- **`subscription_payment` changes.** `recorded_by_admin_id` may be empty, for an online payment
  only (a CHECK says so); a unique index on `reference` where `method = 'razorpay'` means a
  Razorpay payment id is recorded once, whoever records it. Migration 0043 stops, naming the rows,
  if hand-recorded Razorpay payments already share a reference. Online payments show in
  `/admin/billing/payments` like manual ones, with method Razorpay and `recorded_by`
  "Online (Razorpay)".
- **The amount is the server's.** `POST /subscription/orders {price_id}` reads the price from the
  plan catalogue. Only an active price of at least one rupee on an active paid plan is offered
  (never the trial plan). Razorpay's answer must echo the same amount and currency. A webhook
  whose amount or currency differs from the stored order is ignored.
- **Signatures** (`domain/online_renewal.py`, 100% unit tested). Checkout's answer is
  HMAC-SHA256 over `<order id>|<payment id>` with the key secret (400 `SIGNATURE_INVALID` records
  nothing); the webhook is HMAC-SHA256 over the raw body with the webhook secret, in header
  `X-Razorpay-Signature`. Both are compared in constant time (`hmac.compare_digest`) and an empty
  secret never verifies.
- **One apply, idempotent** (`services/online_renewal.apply_payment`). The order row is locked; a
  paid order is a no-op. Otherwise it moves the subscription with the same rule as a manual
  renewal (`domain/subscriptions.renewal_period`: paying in a trial starts today, early renewal
  adds to the current end, late renewal starts today), records one `subscription_payment`
  (method `razorpay`, reference = Razorpay payment id) and one audit row. Checkout and the webhook
  can arrive in either order and any number of times: one payment, one renewal. The webhook
  answers `applied`, `duplicate` or `ignored` (200); only a bad signature or a body that is not
  JSON is 400, and 404 while no webhook secret is set.
- **Read-only companies can pay.** `POST /subscription/orders` and `/verify` joined the exception
  list in `services/subscription_access.py` (the webhook takes no company from the address, so it
  never meets that check). The owner is writable again on the next request.
- **Owner only.** `GET /subscription`, orders and verify are owner-only (403 for others); other
  roles see "Ask your owner to renew" on the page. The owner sees Duolink's plan prices there: it
  is the company's own bill, not an admin answer, so the money-field rule for `/admin` is
  unchanged.
- **Audit.** New platform action `subscription_pay_online` (no admin; plan, amount, Razorpay
  order and payment ids, `via`, period). No key, secret or signature is ever logged or stored.
- **UI.** Plan & billing (`/settings/plan`, and `/plan` for every role, which the banner links to
  once online renewal is on): plan, status, end date, the prices with the date each would run to,
  and "Pay with Razorpay" (Razorpay's own Checkout script, loaded only when the owner pays). The
  production nginx policy allows Razorpay's script, frame and beacon hosts.
- **Not built.** Refunds (a refund in the Razorpay dashboard is not seen; reverse the payment by
  hand in Payments), card-on-file or automatic renewals, and an invoice (Duolink raises its GST
  tax invoice in its own books).

**Built (M22: support tickets, migration 0035):** a company raises a question from inside the ERP
and Duolink answers it from the admin.

- **Tables** (all company-owned: `tenant_id`, row-level security, `tenant_isolation` and
  `platform_admin` policies).
  - `support_ticket`: `number` (`T-000012`), `subject` (3 to 200 characters), `category`,
    `priority`, `status`, `raised_by_user_id`, `assigned_admin_id`, `last_reply_at`,
    `company_seen_at`, `admin_seen_at`, `closed_at`.
  - `support_message`: `ticket_id`, `body` (1 to 5000 characters), `author_kind` (`company_user`
    or `platform_admin`), `author_user_id` or `author_admin_id`, `created_at`. It is
    **append-only**: the `forbid_ledger_change` trigger refuses UPDATE and DELETE.
  - `company_counter`: `tenant_id`, `name`, `next_value`. A gapless counter per company,
    allocated by `allocate_company_number` in `services/numbering.py` inside the saving
    transaction.
- **Decision: ticket numbers.** The `DocType` series is scoped to a shop (the number carries the
  location code). A ticket belongs to the company, not to a shop, so it uses the new per-company
  counter instead and reads `T-000012`.
- **Vocabulary.** Categories: `sign_in`, `billing`, `gst_eway`, `stock`, `printing`, `other`.
  Priorities: `low`, `normal` (default), `high`, `urgent`. Statuses: `open`, `in_progress`,
  `waiting_on_company`, `resolved`, `closed`.
- **Rules** (`domain/support.py`, unit tested).
  - A company reply returns a `waiting_on_company` or `resolved` ticket to `open`. A closed
    ticket takes no company reply (409 `TICKET_CLOSED`).
  - A Duolink reply with a message and no status moves an `open` or `in_progress` ticket to
    `waiting_on_company`; other statuses stay. A status sent with the reply wins.
  - Neither a message nor a status is 422. A message on a closed ticket needs a status that
    reopens it, otherwise 409 `TICKET_CLOSED`. Setting a status moves `closed_at` with it.
  - Only the person who raised a ticket can close it (403 `TICKET_NOT_YOURS`).
  - The owner and the accountant see every ticket of the company; a counter user sees only their
    own. Another counter user's ticket answers 404 `TICKET_NOT_FOUND`, the same as a missing one.
- **Unread.** Each ticket keeps `company_seen_at` and `admin_seen_at`. A ticket is unread for the
  company when Duolink's newest message is later than `company_seen_at`; for Duolink when the
  company's newest message is later than `admin_seen_at`. Opening a ticket sets the timestamp, so
  it is read for the whole company side, not per user. `GET /support/tickets/unread-count` feeds
  the dot on Help and is polled every 60 seconds.
- **Names.** The company never sees which admin answered: every Duolink message and the assignee
  show as "Duolink Support". Duolink sees the real names.
- **Read-only companies.** Raising a ticket, replying and closing work while the company is
  read-only. `POST /support/tickets` and `POST /support/tickets/{id}/reply|close` joined the
  exception list in `services/subscription_access.py` (M21).
- **Duolink side.** Any admin role, Support included, may reply to and update tickets. The
  Support-403 test (`test_platform_staff.py`) lists these two writes as the explicit exceptions.
  The list can be filtered by status, priority, company, assigned to me or unassigned, and
  search; its `counts` (by status, plus `urgent_open` and `unassigned`, which count tickets not
  resolved or closed) ignore the status filter itself. The counts are what the M24 bell will use.
- **ADR 0013 note.** The admin may read ticket subjects and messages, because the company writes
  them to Duolink. The money-field test is unchanged, and no support answer carries an
  amount-like key.
- **Audit.** New platform actions `support_reply` and `support_update`. They record the ticket
  number, the status change and whether a message was sent, never the text.
- **UI.** Company: Help in the user menu (with the unread dot), `/help` list, `/help/:id` thread
  with Close, and the new-ticket form. Admin: Support page (Alt 9) with tiles, filters and the
  thread, "Assign to me" and, for a Super Admin, an assignee select; and a Support tab on the
  company page.
- **Not built.** The notifications bell for new and urgent tickets (M24), attachments on tickets,
  and email notifications.

**Built (M23: owner-granted support access, migration 0036):** with the owner's consent a Duolink
Super Admin enters a company read-only, for a set time, under a banner, with everything audited.

- **Tables** (company-owned: `tenant_id`, row-level security, `tenant_isolation` and
  `platform_admin` policies).
  - `support_access_grant`: `granted_by_user_id` (an owner), `starts_at`, `ends_at`,
    `include_costs` (default false), `reason`, optional `ticket_id`, `revoked_at`,
    `revoked_by_user_id`. Audited. At most one grant is live: a new grant revokes the live one
    (and ends its sessions) under a per-company advisory lock.
  - `support_session`: `grant_id`, `admin_id`, `reason`, `started_at`, `expires_at` (the token's
    expiry), `ended_at`, `end_reason` (`exited`, `revoked`, `grant_ended`, `replaced`,
    `admin_not_allowed`), `request_count`.
  - `support_session_event`: `session_id`, `at`, `method`, `path`, `refused`. **Append-only**
    (`forbid_ledger_change`). Method and path only: never a body or a query string. Kept at least
    a year (`domain.support_access.EVENT_RETENTION_DAYS`; nothing prunes yet).
- **Rules** (`domain/support_access.py`, unit tested, 100% covered). Durations are 1, 4, 24 or 72
  hours (422 otherwise). The token lasts the earlier of 2 hours and the grant's end. A support
  session may only read, plus `POST /api/v1/support-session/exit`. `refusal()` decides, in order:
  wrong company, session missing, session ended, grant revoked, grant ended or not started, admin
  no longer an active Super Admin.
- **Owner API** (`/support-access`, the owner in person: counter and accountant get 403, and a
  support session reading as owner gets 403 `SUPPORT_READ_ONLY`, so it cannot see or touch the
  grant that governs it). Grant and revoke are on the read-only exception list: an expired
  company can still grant and always revoke.
- **Entering** (`POST /admin/tenants/{id}/support-session {reason}`, Super Admin only). 409
  `NO_SUPPORT_GRANT` without a live grant; 409 `TENANT_NOT_OPEN` for a suspended or cancelled
  company. The admin's earlier open session at that company ends (`replaced`). The answer holds
  `entry_url`: `https://<slug>.<domain>/support-entry#token=...`, a fragment, so no server log
  holds it.
- **The third token type.** `typ = support`, carrying admin id, tenant id, grant id and session id
  (`core/security.py`). The platform API and company user checks each refuse the other types.
- **The gate** (`api/deps._support_gate`, runs for every company request, signed in or not). A
  support token must be for this company's address (else 401), and its session open, grant live
  and admin still an active Super Admin, checked **on every request** (else 401
  `SUPPORT_SESSION_ENDED`, and the session is closed in the database). Then the request is logged
  and counted in its own transaction, a non-GET answers 403 `SUPPORT_READ_ONLY`, and the database
  session is marked read-only for the request: any INSERT, UPDATE or DELETE through it raises
  the same 403, so a GET that would write on the side (the Tally export records an export event)
  is refused too.
- **The support principal.** Role `owner` for reads, user id 0 (no company user), username
  `duolink-support`. `sees_cost` equals the grant's `include_costs`, so without it the same
  response models as a counter user are chosen. It writes no company audit row under a user id;
  its acts show as "Duolink support: <admin>". Reading a ticket from inside does not mark it read
  for the company.
- **Audit.** Entering and exiting write `support_session_start` and `support_session_end` to
  `platform_audit_log` (session, grant, reason, expiry, whether cost was allowed, never the token),
  and `support_enter` and `support_exit` to the company's `audit_log` (new `AuditAction` values).
  `GET /admin/audit/support-sessions` is the "Company access" tab: every session with its
  request count, plus how many are open and how many are `stale` (never ended, token expired; the
  M24 bell will use it).
- **UI.** Company: Settings, Duolink support access (grant form, live grant with countdown, Turn
  off now, history); `/support-entry` reads the token from the fragment, removes it from the
  address bar and keeps it in memory only (no refresh cookie is ever tried in a support visit); the
  amber banner on every screen; every save button off with "Read-only support session". Admin:
  an Access tab on the company page, and a Company access view on Activity.
- **Not built.** The bell entry for an open session after its token expired (M24 reads
  `stale`), pruning of events older than a year, and a per-session event viewer in the admin.

**Built (M26: document numbering and company data management, migration 0039):** a Super Admin sees
and sets a company's number series and deletes selected kinds of its business data, or all of it.
Rules in `domain/numbering.py` and `domain/data_management.py` (100% covered); routes in
`api/v1/admin/company_data.py` (`/tenants/{id}/data...`, `/tenants/{id}/numbering`); services in
`services/platform/data_catalogue.py`, `data_management.py` and `numbering.py`. Every route is Super
Admin only, reads included.

- **Catalogue** (`data_catalogue.py`), a hand-written list of 21 kinds: attachments, lost sales,
  GSTR-2B imports, quotations and proformas, bill lots, credit and debit notes, transport, sales
  bills (lines, e-way bills, IRNs, drop-ship links), purchases (costs, batches), orders and goods
  receipts, payments and write-offs, cash book, daily closings, bank statements and lines, stock
  transfers, counts, adjustments and write-downs, rates and schemes, opening balances, approvals,
  the stock and party ledgers, items and units, parties and sites. Each has its tables (children
  first), a headline table for the count, four identifying columns for View, and `blocked_by`: the
  kinds whose rows point at it by foreign key. A kind that posted ledger rows (`stock_refs`,
  `party_refs`) takes them with it; so do attachments of its documents. The `ledgers` kind (what is
  left) is held back until every posting kind is gone.
- **Never touched** (`PRESERVED`): users, sessions, locations, `shop_settings` (logo, bill
  templates), `document_sequence`, `company_counter`, subscription and its payments, support
  tickets and messages, `audit_log`, `platform_audit_log`, and the set-up lists a company starts
  with (cost components, expense categories, bank accounts, Tally ledger names). The dependency test
  (`test_data_catalogue.py`) checks against `pg_constraint`: every table with `tenant_id` is in the
  catalogue or preserved, every declared blocker is a foreign key and every foreign key between
  kinds is declared, the order is valid, nothing outside points into the catalogue, and every ledger
  `ref_type` belongs to a kind.
- **Inventory:** per kind the count, per-table counts and what blocks it ("Parties and sites is
  blocked by 120 Sales bills"; ledger rows that a selected kind takes with it are not counted).
  **View:** the latest 25 rows, four columns. **Preview:** counts per table, stored files and the
  blockers for a selection or `all`. An unknown key is refused (422 `UNKNOWN_DATA_KIND`).
- **Delete selected** (`DELETE`) and **delete everything** (`DELETE`, the company's exact name, a
  tick): typed words compared exactly (no trimming), wrong ones answer 422 and delete nothing. A
  selection blocked by a kind not selected answers 409 `DATA_BLOCKED` naming it. Then: a protected
  company backup is taken (M25) and the deletion is refused if it fails (409
  `SAFETY_BACKUP_FAILED`); one transaction inside `data_purge`, kinds in catalogue order, one
  DELETE per table (no TRUNCATE, no disabled constraint, no `session_replication_role`); a row that
  points at another row of its own table is cleared first; `document_sequence` of the emptied series
  is reset to 1; audit `company_data_deleted` / `company_data_deleted_all` with per-table counts,
  total, backup id and series moved; stored files are removed after the commit. Any failure rolls
  back, is audited as `company_data_delete_failed` and answers 400 `DATA_DELETE_FAILED`.
- **Numbering:** one row per shop, document type and financial year. The prefix is the location
  code plus the document type's suffix, so there is no free-text prefix to edit. **Highest existing**
  is read from the documents (shop and financial year, never the prefix); **configured next** is
  `document_sequence.next_value`. The next number must be at least the highest plus one (409
  `NUMBER_TOO_LOW`, 1 when nothing is left), a reason is required (422 `REASON_REQUIRED`), and a
  series with no counter yet can be started. Each change writes `document_sequence_event` (from,
  to, floor, reason, admin) and the audit `numbering_set`.
- **`verify`:** `numbering_check` accepts a gap that an event explains (from the lower of the old
  counter and the floor, up to the new next number) and a series a deletion reset.
- **Audit actions:** `numbering_set`, `company_data_deleted`, `company_data_deleted_all`,
  `company_data_delete_failed`.

**Built (M25: backup and recovery from the admin, migration 0038):** Super Admins take, verify,
download, upload, restore and delete backups of the whole platform or of one company; Support only
reads the list. Rules in `domain/backups.py` (100% covered: names, manifest check, foreign-key
order, retention, schedule, command lines); routes in `api/v1/admin/backups.py`; services in
`services/platform/backups.py`, `company_archive.py`, `purge.py` and `services/process_runner.py`.

- **Tables** (platform-only, no `tenant_id`; the company of a backup is `company_id`):
  `platform_backup` (kind, source, file name, size, SHA-256, schema revision, status, protected,
  note), `platform_backup_job` (kind, status, step, error code and message, the archive restored,
  the safety copy taken) and `platform_backup_schedule` (one row: `daily_time`, `keep_daily`,
  `keep_weekly`, `keep_monthly`; defaults 02:30, 30, 8, 12). All three are in the shared-table set of
  `test_tenancy.py`.
- **Jobs.** A request makes a job and answers 202; one daemon thread with its own session does the
  work (the smallest thing that fits one `backend` container). The page polls the job. A job
  `running` for more than six hours is treated as dead and blocks nothing.
- **Platform backup:** `pg_dump --format=custom` and, when files are on a local folder, the files
  tarball, named as `scripts/backup-loop.sh` names them (`erp-YYYYMMDD-HHMM.dump`,
  `erp-files-YYYYMMDD-HHMM.tar.gz`), verified with `pg_restore --list` and a SHA-256. The nightly
  loop now records every run in `platform_backup` (source `scheduled`) through
  `python -m app.scripts.backup_schedule`, so one list shows everything. **Platform restore stays a
  command** (`scripts/restore.sh`); the list shows it beside each platform backup and the admin
  never runs it.
- **Company backup:** for every table with `tenant_id`, `COPY (SELECT ... WHERE tenant_id = :id)`
  as CSV with a header, in foreign-key order, plus the company's attachments, logo and closing
  PDFs, and `manifest.json` (tenant id and slug, schema revision, rows and SHA-256 per table, size
  and SHA-256 per file). Packed as `.tar.gz`, never a filtered `pg_dump`. Left out on purpose:
  Duolink's own rows (`platform_audit_log`, `subscription`, `subscription_payment`) so a restore
  cannot rewrite what a company paid; `auth_session` is deleted on restore but never exported
  (everyone signs in again); `audit_log` is exported but never deleted or overwritten.
- **Company restore** (typed `RESTORE`): the archive must name this company (409
  `BACKUP_WRONG_COMPANY`) and this schema revision (409 `BACKUP_SCHEMA_MISMATCH`), checked when the
  request is made. The job then takes a **protected** company backup, checks the file against its
  stored SHA-256 and every member against the manifest (a mismatch is `BACKUP_CORRUPT`), and in
  **one transaction** deletes the company's rows (children first, behind the purge switch), loads
  the CSVs (parents first), resets id counters to at least the maximum id, puts the files back and
  runs `services/verify.run_checks` for the company. Any failure rolls the transaction back, leaves
  the company as it was, is audited (`backup_restore_failed`) and keeps the safety copy. The error
  text of an unexpected failure is generic: a row is never echoed.
  `COPY ... FROM` is refused on a table with row-level security, so each table is loaded through a
  temporary table and one `INSERT ... SELECT`.
- **Purge switch.** Migration 0038 redefines `forbid_ledger_change()`, `forbid_issued_delete()` and
  `forbid_issued_edit()` to allow the operation only when `app.platform` and `app.data_purge` are
  both `on` in the transaction. `services/platform/purge.data_purge(db)` sets the second, transaction-
  local, for a platform session only. The company restore uses it; M26 reuses it.
- **While a company restores,** `get_tenant` answers 403 `TENANT_RESTORING` for that company only.
  The switch keeps a per-company set in memory and also reads running restore jobs (cached 5
  seconds), so every API process sees it. M24's global in-memory `restoring` flag is untouched: it
  would close every company for one company's restore.
- **Download** is streamed by an authenticated endpoint and audited. **Upload** accepts a `.tar.gz`
  up to 200 MB whose manifest names a company here and this schema revision; the stored name is
  made by the server, never taken from the upload. **Delete** needs `DELETE` and refuses a
  protected backup (safety copies are never pruned or deleted).
- **Schedule and retention.** Pruning keeps the newest nightly copy of each of the last
  `keep_daily` days, `keep_weekly` weeks and `keep_monthly` months, and never touches protected,
  manual, safety, uploaded, company or running backups; a failed nightly run is pruned.
- **Process safety.** `pg_dump`, `pg_restore` and `tar` start only through
  `services/process_runner.py`: an argv list, `shell=False`, an absolute path found in `PG_BIN_DIR`
  or a system folder, the password only in `PGPASSWORD`, a timeout that kills the process. The page
  and `GET /admin/backups/summary` say plainly when a tool or the folder is missing.
- **Audit actions:** `backup_create`, `backup_download`, `backup_upload`, `backup_delete`,
  `backup_restore`, `backup_restore_failed`, `backup_schedule_update`.

**Built (M24: system health, notifications, maintenance mode, audit log, migration 0037):** how
Duolink watches and, when it must, closes the platform. Rules in `domain/platform_health.py`
(100% covered); admin routes in `api/v1/admin/system.py` and `monitoring.py`; services in
`services/platform/system.py` and `services/maintenance.py`.

- **Table.** `platform_maintenance`: one row (`CHECK id = 1`, inserted by the migration, off):
  `enabled`, `message`, `changed_by` (a name, not a key), `enabled_at`, `updated_at`. Platform-only,
  so no `tenant_id`; it is in the shared-table set of `test_tenancy.py`.
- **Health** (`GET /admin/system/health`, every admin role): API (`started_at`, uptime, `APP_VERSION`
  as the build stamp, the newest release in `CHANGELOG.md` when the file is shipped, Python
  version, environment); database (up, round trip in ms, size, connections in use, server
  version, the migrations check of the company System page); disks (free space on `BACKUP_DIR` and
  a local `STORAGE_DIR`; a folder that is not configured shows "not watched"); backup (the
  `.last-success` marker the backup loop writes, else the newest dump, as the company System page
  reads it; the `.offsite-success` marker `scripts/offsite-sync.sh` writes); the e-way bill provider
  check; counters (companies, active users, open sessions, audit events today and admin actions
  today counted from midnight in India, open tickets). It reuses `verify.py`'s checks. No key
  carries a secret, a URL or a connection string (tested by key and by value).
- **Bell** (`GET /admin/notifications`, computed on read, no table). Items, each with `id`, `level`
  (`critical`, `warning`, `info`), `title`, `body`, `link`, most serious first:
  expired companies (critical); backup older than 26 hours or none recorded, when `BACKUP_DIR` is
  set (critical); a watched disk under 20% free (critical); subscriptions ending within 7 days,
  trials ending within 7 days, urgent open tickets, support sessions left open (warning); more
  than 10 failed admin sign-ins in 24 hours (warning); new tickets, that is status `open` (info).
  Subscription counts are the Subscriptions list's own, and the ticket counts are the Support list's
  own `counts`, so the bell and the lists agree.
- **Maintenance.** `GET /admin/system/maintenance` (any admin) and `POST` (Super Admin; `enabled`,
  optional `message` up to 300 characters, 409 `MESSAGE_TOO_LONG`), audited as `maintenance_on` and
  `maintenance_off`. Each API process holds a `MaintenanceSwitch` on `app.state` that reads the row
  at most every 5 seconds and takes its own changes at once, so it survives a restart (a rebuilt
  app reads the row) and a change made by another process shows within 5 seconds. `get_tenant`,
  which every company route passes, answers 503 `MAINTENANCE` (`message`, `maintenance_message`,
  `retry_after_seconds`) while it is on. Never closed: `/admin/*` (a separate dependency), `/health`,
  `/health/live`, `/health/ready`, `GET /tenant`, `GET /tenant/logo` and `GET /maintenance` (the
  open notice the company screen polls). The switch has a second, in-memory `restoring` flag for
  Milestone 25's restore; it is never stored, so a restart forgets it, and the two are shown apart
  (`operator_enabled` and `restoring`). A restore wins when both are set.
- **Audit log.** `GET /admin/audit` gained `admin_id`, `date_from` and `date_to` next to `tenant_id`
  and `action`; `GET /admin/activity` (sign-ins) gained the dates. Dates are whole days in India,
  both ends included; an end before the start is 409 `DATE_RANGE`. `GET /admin/audit/export` (Super
  Admin) returns the same filtered rows as CSV, up to 50,000, with cells that start with `=`, `+`,
  `-`, `@`, tab or carriage return prefixed so a spreadsheet does not run them; the export is
  audited as `audit_export` with the filters and the row count.
- **Platform settings** (`GET /admin/system/settings`, read-only): the environment's security
  configuration (never a secret, key or URL) and the lifecycle numbers (trial days, banner days,
  bell thresholds).
- **UI.** Admin: a bell with a count in the top bar; System (Alt 0) with the health cards and the
  maintenance switch (Super Admin, with a confirmation); Audit log with the tabs Admin actions,
  Company access and Sign-ins; Platform settings. Company: a full-page "Back soon: message"
  screen that asks again every 30 seconds and at once when a call is answered 503 `MAINTENANCE`.
- **Not built.** The "Company access" tab and the open-support-session bell item need Milestone
  23's tables (a parallel branch): the tab says so, and `services/platform/system.open_support_sessions`
  returns 0 until the merge wires it. Disk space is the server's, not per company.

**Built (M27: GSP and GSTIN-lookup API admin, migration 0040):** Duolink's shared GSP account and
a GSTIN lookup are set up, tested, limited and watched from the admin (ADR 0013 point 7).

- **Tables.** `platform_integration` (one row per kind, `gsp` and `gstin_lookup`, seeded by the
  migration) and `gstin_cache` (public registry answers shared by all companies) are
  platform-only: no `tenant_id`. `integration_call` has a nullable `tenant_id` (blank for a
  Duolink admin's own call), row-level security and both policies. Its columns are `kind`,
  `operation`, `outcome` (`ok`, `failed`, `cached`, `blocked`), `error_code`, `latency_ms`, `at`:
  there is no column for a request or a response body.
- **Credentials.** Stored as one Fernet token (`app/core/crypto.py`), key from
  `INTEGRATION_SECRET_KEY`. The app refuses to start if keys are saved and the key is blank (a
  malformed key refuses at settings load). Only `key_last4` is readable. No endpoint returns a
  credential; a blank field on Connect keeps the saved value; the audit log holds the last 4,
  the provider and which fields changed, never a value. A failure message is scrubbed of every
  credential and cut to 200 characters.
- **Precedence** (`services/gsp/__init__.py`). Saved settings, then (lookup only) the GSP
  account's saved settings, then the `GSP_*` environment. The pretend provider is refused when
  connecting in production (409 `FAKE_NOT_IN_PRODUCTION`) and at build time.
- **Calls.** Every e-way bill, IRN and lookup call goes through `services/integration_calls.py`:
  it is timed, counted, and updates the last success or failure of the saved connection. A failed
  call is saved at once (the document is not).
- **Limits** (`domain/integrations.py`, unit tested). Per company: daily and monthly calls, warn
  at a percent, and the GSTIN cache hours. Defaults 50 a day, 500 a month, 80%, 168 hours. Only
  `ok` and `failed` calls use the allowance.
  - **GSTIN lookup** (`POST /parties/gstin-lookup`, owner or counter): a fresh cached answer is
    returned and logged `cached` (no provider call); over a limit answers 429
    `GSTIN_LOOKUP_LIMIT` and logs `blocked`; a provider failure is 502 and logs `failed`.
  - **GSP** limits only warn and show in the per-company table. A bill is never held back.
- **Admin** (`/admin/integrations`). Support reads the status only; every change, test, usage,
  per-company usage, recent failures (operation, company, error code) and the admin's own
  lookup for onboarding need a Super Admin. Audit actions: `integration_connect`,
  `integration_test`, `integration_disconnect`, `integration_limits`, `gstin_lookup`.
- **UI.** Admin: Integrations (sidebar), two cards with a write-only connection form, test,
  limits, usage tiles, a per-company table and recent failures. "Fetch details" next to GSTIN on
  the party form and the onboarding form.
- **Not built.** The provider's real taxpayer-search and ping paths are placeholders in
  `services/gsp/sandbox.py` until a provider is chosen; no email when a company nears its limit.

**Built (M28: bill templates per company, migration 0041):** Duolink gives a company its own bill
design for each kind of document, and a second logo, without changing anything already issued.

- **Uploaded HTML is data, never a template engine.** The placeholder grammar lives in
  `domain/bill_template.py` and `domain/bill_html.py` (pure, 100% covered). A placeholder is
  `{{key}}` or `{{key|format}}` with a key from the field registry and a format of `symbol`
  (prefix ₹) or `upper`. Anything else between `{{ }}`, `{% %}` or `{# #}` is unknown: it prints
  blank and the diagnostics list it. Nothing is evaluated, no value is read twice (a customer
  called `{{company.gstin}}` prints as written), and every value is escaped.
- **Slots.** `tax_invoice`, `proforma`, `quotation`, `credit_note`, `debit_note`. A slot has one
  active design per company (partial unique index) and versions that count up per company and
  slot.
- **Field registry.** About 110 fields in nine groups (`invoice`, `note`, `einvoice`, `company`,
  `customer`, `consignee`, `item`, `hsn`, `totals`), each with a description, a sample value and
  the slots that fill it. It is built from what `invoice_a4.html` and `note_a4.html` print:
  `services/bill_data.py` turns the context the built-in layouts get into the registry's text
  values, so a design and the built-in layout cannot disagree about a figure. A tax that does not
  apply (IGST on an intra-state document, CGST and SGST on an inter-state one) prints blank, never
  0.00.
- **Repeating rows.** The `<tr>` holding `{{item.*}}` is cloned once per line with its classes,
  styles and cells kept; the same for `{{hsn.*}}`. A design that is not a table marks the section
  with `<!-- items:start -->` and `<!-- items:end -->` (`hsn:start` and `hsn:end` for HSN).
- **Sanitizer** (tinyhtml5, the parser WeasyPrint uses, with tinycss2). Removed and listed back to
  the uploader: `<script>`, every `on*` attribute, unsafe links, `<iframe>`, `<object>`,
  `<embed>`, `<base>`, `<link>`, forms (their content stays), meta refresh, inline SVG and
  MathML, CSS `@import`, `expression()`, `behavior`, `-moz-binding` and any `url()` that is not
  one of the design's own images. An image may be the design's own uploaded file or a company
  image placeholder (`{{company.logo}}`, `{{company.secondaryLogo}}`, `{{einvoice.qr}}`);
  anything else loses only that image. Nesting is capped at 200 and elements at 20,000. A style
  sheet with nothing to remove is kept byte for byte, and cleaning settles after one pass. The
  renderer cleans again before it draws, and WeasyPrint is given a fetcher that serves only
  `asset:<name>` from the design's own images and refuses every file and network address.
- **Limits.** 500 KB of HTML (UTF-8), 2 MB and PNG or JPEG per image (by content, not name),
  20 images, unique image names of letters, digits, dot, dash and underscore.
- **The GST fields stay.** A design for a tax invoice, credit note or debit note is refused
  (409 `TEMPLATE_MISSING_FIELDS`, listing what is missing) when it leaves out a field the rules
  require: seller's name, address and GSTIN; document name, number and date; copy marking and
  the e-Invoice IRN or QR (tax invoice); buyer's name, address and GSTIN; place of supply; each
  item's description, HSN, quantity and unit, taxable value; the rate of tax; the amount of CGST,
  SGST and IGST (shown per item, per HSN or in the totals); the total; and, for a note, the
  original document's number and date. A proforma or quotation must carry its not-a-tax-invoice
  declaration and may not call itself a tax invoice (409 `TEMPLATE_WORDING`). Anything else a
  design omits is a warning at most.
- **Tables.** `bill_template` (`slot`, `name`, `version`, `html_key`, `html_sha256`, `html_size`,
  `is_active`, `uploaded_by_admin_id`, `removed`, the second-logo snapshot, `activated_at`) and
  `bill_template_asset`; both company-owned with the two policies. The HTML is stored through
  `services/storage.py`, content-addressed.
- **Pinning.** `sales_invoice`, `sales_quote`, `credit_note` and `debit_note` gained a nullable
  `bill_template_id` (RESTRICT), set once in the insert from the slot's active design. No row is
  rewritten and `forbid_issued_edit` is never fired, because it is only set at insert. A reprint
  uses the pinned design; a null pin is the built-in layout, so a design activated later never
  restyles a bill issued before it. A design some document points at is immutable and cannot be
  deleted (409 `TEMPLATE_IN_USE`); an active design must be deactivated before deleting (409
  `TEMPLATE_ACTIVE`). Deactivating sends new documents back to the built-in layout. If a pinned
  design's files are lost from storage, the bill still prints on the built-in layout and the
  loss is logged.
- **Second logo.** `shop_settings.secondary_logo_*`. Each design snapshots it when uploaded;
  setting or removing the logo re-points only the designs no document uses, so a printed bill
  keeps its logo.
- **Preview.** `POST .../{id}/preview` draws the design with sample data through the renderer
  real bills use, marked as a sample on every page. It reads nothing of the company's, so
  Support may ask for it (the second explicit Support write exception, next to ticket replies).
- **Diagnostics.** Unknown placeholders, placeholders of another slot, line or HSN placeholders
  outside a row, placeholders in styles (never filled), item and HSN row counts, images used,
  images missing from the upload or unused, the page size, what cleaning removed, and warnings.
- **ADR 0012.** The admin answers names, counts and sample text only, never a figure from the
  company's books; no answer key matches the money words.
- **Audit.** New platform actions `bill_template_upload`, `bill_template_activate`,
  `bill_template_deactivate`, `bill_template_delete`, `secondary_logo_set`,
  `secondary_logo_remove`: slot, version, name, sizes and counts, never the HTML.
- **UI.** A Bill design tab on the company page: a card per slot with its versions, preview in a
  frame, the checks list, the upload form (HTML and images), the second logo and the
  placeholder table.
- **Not built.** An editor for the HTML in the browser, a primary-logo snapshot (the primary logo
  is the company's current one), thermal-printer layouts and a per-shop design.

**Built (M29: PWA shell and force update, migration 0042):** the ERP installs as an app and picks
up a new release reliably. Duolink can tell every open browser to look for it now.

- **Table.** `platform_app_update`: one row for the whole platform (a CHECK keeps `id = 1`):
  `generation`, `forced_at`, `forced_by`. It is not a company's row, so it has no `tenant_id` and
  no row-level security; it is on the shared list in `test_tenancy.py`. Migration 0042 creates the
  row at generation 0 and widens the audit CHECK by hand for `app_update_force`.
- **Installable.** `GET /tenant/manifest.webmanifest` (open, `no-cache`) serves the manifest:
  the company's name (`short_name` the first word, at most 12 characters), `display: standalone`,
  and icons: the company's logo first (an SVG, or a square PNG whose size is read from the file),
  then the Duolink mark and its maskable form, served from `/icons/`. `domain/pwa.py` builds it
  (unit tested, 100%). The admin console has a fixed `/admin.webmanifest`. `main.tsx` adds the
  right `<link rel="manifest">` by host.
- **Service worker** (`src/pwa/sw.ts`, bundled to `/sw.js` by `scripts/serviceWorker.ts` after
  `vite build`; no PWA plugin is installed). It precaches the app shell only: `index.html`, the
  entry script and what it imports, its CSS, fonts, the `public/` files. The admin console's
  chunks are left out so a shop never downloads them. **No API answer is ever cached:** the
  routing rule (`src/pwa/swRoutes.ts`, tested) sends every `/api` request, every non-GET request
  and every other origin straight to the network. A page load is network first with the cached
  shell as the fallback. Nothing takes over by itself: there is no `skipWaiting` on install.
- **No offline billing.** With the network off the shell opens and a notice reads "No
  connection. Bills and other changes cannot be saved until the network is back." Every save is a
  network call, so a bill cannot be saved without the server numbering it.
- **Update flow** (`src/pwa/updates.ts`). The worker is registered in the production build only.
  The browser is asked to check for a new `sw.js` every 30 minutes and whenever the window gets
  focus. A new build installs and waits; a toast says "A new version is ready" with **Update now**
  and **Later**. Update now tells the waiting worker to take over and reloads once, after
  `controllerchange`. It does nothing, and says why, while any form has unsaved changes
  (`useUnsavedChanges`, used by the sales bill and purchase entry forms; it also asks the browser
  before a tab is closed). Nothing reloads by itself.
- **Force update.** `POST /admin/system/force-update {reason?}` (Super Admin) adds one to the
  generation in one statement and audits `app_update_force` (generation and reason). It reloads
  nobody and touches no company data. `GET /tenant` now carries `app_generation`; the open app
  reads it again every 5 minutes and on focus, and when it changes calls
  `registration.update()`, the same check the browser already makes. If a new build exists the
  toast appears; the person still chooses when.
- **Diagnostics.** Admin page "App and updates" (sidebar, `GET /admin/system/app-update`, any admin
  role): the frontend and backend build stamps, whether this browser can install the app, the
  service worker state, whether the offline shell is cached, whether an update is waiting, the
  user agent, the generation and who last forced it, and the Force update form (Super Admin
  only). The backend build is `APP_BUILD` (default `dev`); the frontend's is `APP_BUILD` at build
  time or else the build time.
- **Decisions.** No `vite-plugin-pwa` (not installed, and there is no network): the worker and
  its build step are written by hand. Forcing is a counter, never a push: a browser with no new
  build sees nothing.
- **Not built.** Offline data, offline billing, push notifications, background sync.

**Built (Milestone 1):** `shop_settings` (with `logo_key`, `logo_type`, `logo_sha256`, all set or
all empty, for the shop's logo: UI refresh T10), `location`, `app_user`, `user_location`,
`auth_session`, `audit_log`, `document_sequence`. A GSTIN is checked for format and check
digit, and its first two digits must equal the state code it is stored with. A location code
cannot change once created (it is printed inside document numbers).

**Built (Milestone 2):** `item`, `item_unit`, `party`, `site`.

- `item.base_whole_only` (added to the model above): bags and pieces are counted in whole
  numbers, so a conversion that would give 30.2 bags is refused. `item.base_unit` cannot change
  once the item exists.
- Units: the base unit is implicit (factor 1); `item_unit` lists the others. When an item is
  counted in kg and has `weight_per_piece_kg`, "piece" is available automatically (G7). The item
  screen no longer asks for the weight per piece (owner, 2026-11-28: items are priced by kg); an
  item that already has one keeps it, and the API and the Excel import still accept it.
- Pipes are described by size, not weight: `item.diameter_mm` (outer diameter) and
  `item.thickness_mm` (wall thickness), both optional, asked on the item screen in place of
  "Size" when the category is Pipes (migration 0046).
- `item.min_margin` is owner-only: counter staff and the accountant get `ItemOut`, the owner
  `ItemOwnerOut` (B4). Items are created and edited by the owner only; everyone can read them.
- Credit terms on a party (`credit_allowed`, `credit_limit`, `credit_days`) are set by the owner
  only (B8); a null limit or days means the shop default from `shop_settings`. Counter staff
  can create and edit customers and sites. A supplier has no sites, segment or credit.
- A site with no GSTIN prints "URP" on e-way bills (G13). A GSTIN's first two digits must match
  its state code, on shop settings, parties and sites.
- Excel import: one row per item, columns `name, category, brand, hsn, gst_rate, base_unit,
  base_whole_only, size, grade, weight_per_piece_kg, min_margin, units` (`units` is
  `unit:factor[:whole]` separated by commas). Same name updates the item; one bad row refuses the
  whole file; `dry_run=true` checks without saving.

**Built (Milestone 3):** `opening_balance`, `stock_ledger`, `party_ledger` (see ADR 0006). The
stock ledger moved here from Milestone 4 because opening stock is its first writer.

- `opening_balance.kind`: `stock`, `receivable` (a customer owes us), `customer_advance`,
  `payable` (we owe a supplier), `supplier_advance`. Draft until posted, then locked.
- `party_ledger` replaces the `v_party_ledger` view of the first spec; balances and aging are
  computed by `domain.ledger` (aging buckets 0-30, 31-60, over 60 days since the bill).
- Both ledgers are append-only, enforced by database triggers.
- Supplier payables, advances and what we owe are visible to the owner and accountant, not to
  counter staff; customers' dues are visible to all three roles.

**Built (Milestone 4):** `cost_component`, `purchase`, `purchase_line`, `purchase_cost`,
`payment` (supplier side), `stock_transfer`, `stock_transfer_line`, `stock_count`,
`stock_count_line`; `shop_settings.counter_can_enter_purchases` (G28). See ADR 0007.

- A purchase line is entered in any unit of the item (ton, bag...) and converted to the base unit;
  `goods_value` is the bill's own amount (quantity x rate in the entered unit, to paise), so a
  per-ton price never loses paise. `received_qty` (weighbridge) is what enters stock and divides
  cost, so a shortage raises the unit cost (B1).
- Charges attach to a line (B2) and are priced per ton, per base unit, per trip or flat. A charge
  flagged "on supplier's bill" is added to what we owe the supplier; others are cost only.
- Purchase number: `<location code>P/<FY>/<5 digits>`; transfers `<code>DC/...`; payments
  `<code>R/...`. A supplier's bill number is unique per supplier.
- A transfer is an out and an in at the company average cost, so it never changes value (G6),
  and the origin must hold the quantity (B13). A count's variance is posted at the average cost
  as an adjustment; only the owner posts, and only the owner sees rupee variances.
- Mode `direct` writes the supplier payable but no stock rows (Milestone 9 links it to a sale).
- **Edit and delete (owner, decided 2026-11-28; the one exception to B16).** `PUT
  /purchases/{id}` replaces a purchase's details and lines in place; it keeps its number, so
  the place and the financial year cannot change (`PURCHASE_PLACE_FIXED`,
  `PURCHASE_YEAR_FIXED`). `DELETE /purchases/{id}` removes it. Either one appends reversing
  rows on the bill date: a stock row out at the line's own landed cost (the replay takes it
  back at that cost, so the average is as if it never came) and a supplier debit against the
  purchase number; an edit then posts the new figures. The ledgers stay append-only. A closed
  shop-day does not stop it; a locked GST period does (`PERIOD_LOCKED`). Refused when the
  stock is already sold or moved (`STOCK_ALREADY_USED`), or while a debit note
  (`PURCHASE_HAS_RETURNS`), sold cement lots (`PURCHASE_LOTS_SOLD`), a direct sale
  (`PURCHASE_HAS_DIRECT_SALE`) or, for delete, a transport trip (`PURCHASE_HAS_TRIP`) points at
  it. The audit log keeps the header as it was and a `purchase_lines` event with the old
  lines; a deleted number is explained by that log, not reported as a gap. Migration 0046
  drops the `purchase`, `purchase_line` and `purchase_cost` triggers from 0014.

**Built (Milestone 5):** `market_rate`, `customer_rate`, `item_margin`.

- Rates are stored per base unit, excluding GST, to 6 decimals (G2). The owner types them in the
  unit he quotes in (per ton for steel, per bag for cement); with `rates_include_gst` on, the tax is
  backed out first (118 incl 18% is 100). The typed value and unit are kept for display.
- One market rate per item per day; re-entering the day overwrites it. The latest on or before the
  bill date applies; a rate dated in the future is ignored. A customer rate beats the market rate
  while active; two active customer rates for one customer and item cannot overlap.
- Margin is entered per ton (or per unit) and stored per base unit; suggested rate = average cost +
  margin. Saving a rate below cost or below the item's minimum margin returns a warning to the owner.
- Counter staff and the accountant can read the selling rate and resolve a price; they never
  receive cost, margin, suggestion or flags. Customer rates and margins are owner-only.

**Built (Milestone 6):** `sales_invoice`, `sales_line`; Walk-in customer party seeded.

- Saving a bill is one transaction: advisory locks on its items (so two counters cannot sell the
  last bag together, B13), price from rates (B3), tax per line then totals with a round-off line
  (G3), next gapless number, stock-out rows at the average cost, receivable debit on the
  customer's account (and site), commit.
- Place of supply is the ship-to site's state, else the billing shop's; the seller state is the
  shop settings' state; same state means CGST + SGST, otherwise IGST (G5). A customer with a GSTIN
  makes a B2B bill, otherwise a B2C tax invoice: still a real bill.
- Counter staff cannot choose a price, give a discount or back-date; the API answers 409
  `DISCOUNT_NEEDS_OWNER` or `BACKDATE_NEEDS_OWNER` with `requires_owner_approval` (owner PIN in
  Milestone 7). A price below average cost needs the owner (`BELOW_COST`, message without figures).
  Owner discounts need a reason (G10).
- Each line keeps the average cost at the time (`cost_per_unit`); profit per line and bill is
  taxable less cost and is shown to the owner only. A bill also keeps the customer's pending
  balance and the stock left after each line, for printing.
- `Idempotency-Key` on create: a repeat returns the first bill; the same key for another customer
  or shop is a conflict (G19).
- A4 PDF: `GET /invoices/{id}/pdf?copy=` via WeasyPrint, template `app/templates/invoice_a4.html`
  behind the `InvoiceRenderer` interface (a thermal layout can be added). Layout is the owner's Tally-style template (October 2026):
  title and copy label; e-invoice IRN, acknowledgement and QR when there is one; seller (with
  GSTIN and state), consignee (ship to, or the buyer when collected) and buyer (bill to) with
  GSTIN and state; the details grid (number, e-way bill no., date, mode/terms of payment, the
  quotation it was made from, place of supply, destination, vehicle, terms of delivery; delivery
  note, buyer's order, dispatch and LR boxes print empty for writing in); goods with HSN,
  quantity, rate, per, discount (only when a line has one) and amount; OUTPUT CGST/SGST/IGST and
  rounded off under the goods; Total pinned to the foot of the goods box; amount in words and the
  customer's previous balance; HSN summary per HSN and rate (CGST + SGST or IGST); tax in words;
  company PAN (characters 3-12 of the GSTIN), declaration, terms, bank (name, account, branch and
  IFSC), signatory; "Subject to <jurisdiction> jurisdiction" from shop settings. A long bill runs
  onto a second page with the column heads repeated.
- New-bill screen: a user with one shop is not asked which shop (the page says "Billing from …");
  the vehicle number is asked only when the bill is delivered to a site (it can also be added on
  the e-way bill). A missing customer is added from the bill (owner and counter); a missing item
  is added from the bill by the owner only (item master stays owner-only) and lands on the first
  empty line.
- Quotations and proforma invoices (`sales_quote`, `sales_quote_line`): made on the same screen
  ("Document"), by owner or counter. Priced by the same rules as a bill (rates, owner-only
  discount and price, below-cost needs the owner, GST by place of supply) but with no day lock,
  stock or credit check, because they move no stock and put nothing on the customer's account.
  Own number series per shop and year: `S1Q/26-27/00001` (quotation), `S1PI/26-27/00001`
  (proforma). Optional valid-until date (not in the past). The A4 print uses the bill layout
  titled Estimate/Quotation or Proforma Invoice, with "Valid Until" in place of the terms of
  delivery, and its declaration says it is not a tax invoice. "Make the
  bill" opens a new bill with its customer, shop and lines; the bill is priced again at that
  day's rates and saves `quote_id`, which links it (`invoice_id` on the quote). A quote is billed
  once (409 `QUOTE_ALREADY_BILLED`) and only for its own customer (`QUOTE_OTHER_CUSTOMER`).
  Not built: editing or withdrawing a quote (make a new one), holding the quoted price on the bill.

**Built (Milestone 7):** `approval`; `app_user.pin_hash`; `party_ledger.applies_to`;
`sales_invoice.paid_at_billing`. The planned `payment_allocation` table is not needed: a payment's
allocation is its ledger rows (ADR 0008).

- Credit (B8): a bill's unpaid part (total less money taken with it) is checked against the
  customer's approval, limit (customer's own, else the shop default) and overdue bills. The API
  answers 409 `CREDIT_NOT_ALLOWED`, `CREDIT_LIMIT_EXCEEDED` or `OVERDUE_INVOICES` with
  `requires_owner_approval`. The owner may bill anyway (an audit `override` event records the rule).
- Approvals (G18): owner PIN, one use, ten minutes, for one customer; actions `credit_override`,
  `below_cost`, `discount`, `backdate`. Wrong-PIN lockout after five tries.
- Receipts: counter staff (own shop) and the owner record money received; only the owner pays
  suppliers. Bills the user ticks are paid first, the rest oldest first, extra money is an advance
  (G21). Cash from one customer in a day at or above the limit is refused (G14), cash taken with
  a bill included. No cheques (B7).
- Money can be taken with the bill: one receipt per mode, applied to that bill, printed as
  "Paid at billing" and "Balance due".
- Statements per customer site balance with the combined statement (B9).

**Built (Milestone 8):** `credit_note`, `credit_note_line`, `debit_note`, `debit_note_line`. There is
no separate "return" table: the note is the return document (B16), and what has come back on a
line is the sum of its note lines.

- Credit note (B11): taken for part of one invoice, by counter staff at their own shop or the
  owner. Inside `return_window_days` (default 2) it needs no approval; later it needs the owner
  or a `late_return` PIN approval (409 `RETURN_WINDOW_CLOSED` with `requires_owner_approval`).
  Quantities are in the line's own unit and cannot exceed what is left (422 `RETURN_TOO_MUCH`).
- Value is pro rata to quantity on the line's taxable value (a whole-line return reverses it
  exactly); GST is worked out again per line with the invoice's supply kind; round-off per note.
  Stock goes back to the location it left at the cost it left at; lines delivered direct from a
  supplier restock nothing. The customer's receivable is credited against that invoice number.
- Cancel a bill (owner only, `POST /invoices/{id}/cancel {reason?}`; the screen asks only for a
  confirm, no reason, and the note then reads "Bill cancelled"): the bill is never deleted or
  changed (B16). A credit note for every line, marked `cancels_invoice`, reverses all of it (stock
  back, receivable credited, GST reversed in GSTR-1 as a credit note); the bill then reads
  "Cancelled" with that note's number (`cancelled_by`). Refused when part was already returned
  (409 `BILL_HAS_RETURNS`), when already cancelled (`ALREADY_CANCELLED`), or while a live e-way
  bill or IRN is on it (`CANCEL_EWAY_FIRST`, `CANCEL_IRN_FIRST`). Money taken with the bill stays
  on the customer's account as credit.
- Debit note: owner only. Taxable value is pro rata to the billed quantity on the supplier line,
  GST by supplier state against shop state. Stock leaves at the line's landed cost and cannot
  exceed what is held (B13, 409 `INSUFFICIENT_STOCK`; direct purchases touch no stock). The
  supplier payable is debited against the purchase number. Accountant may read debit notes.
- Numbers: `<location>C/<fy>/<seq>` for credit notes and `<location>D/<fy>/<seq>` for debit
  notes. Notes print as A4 PDFs.

**Built (Milestone 9):** `vehicle`, `trip`, `drop_ship_link`.

- Direct lines (B10, B13): a bill line with source "direct" moves no stock. It may name the
  supplier purchase line (mode `direct`, same item, enough unclaimed quantity) at billing, or the
  owner links it later. The link copies the purchase line's landed cost, so profit stays fixed.
  Profit = sale taxable − quantity × landed cost − freight of the trips on that bill. An unlinked
  direct line is costed at the average cost until linked, and is flagged in the direct-sales
  report. Counter staff may name a purchase from a cost-free list but never see supplier or cost.
- Vehicles (B18): hired ones get a supplier account named "Transport: owner (number)" so freight
  is paid through the normal payments screen; own vehicles (`is_own`) carry no freight.
- Trips: owner records a run (optionally for a sale or a purchase, not both). Freight credits the
  vehicle owner's payable as `TRIP-<id>`; a payment aimed at that reference shows as paid on the
  trip. Trips on a purchase only record the payable (its charge is already in landed cost).
- Cash payments to one person above ₹35,000 a day answer with a warning, not a block (G14).

**Built (Milestone 10):** `eway_bill`, `einvoice` (ADR 0009).

- E-way bill from a saved invoice: Part A from the invoice (shop GSTIN required; buyer GSTIN or
  "URP"; ship-to when delivered), distance and both pincodes typed by the user, optional vehicle
  (Part B) added or changed later. Validity is one day per 200 km or part (to midnight of the last
  day); cancel only within 24 hours, owner only. `required` is shown against the shop thresholds
  (G13) but making one below the threshold is allowed.
- One live bill per invoice; a cancelled one may be replaced. Provider failures save nothing
  (502, retryable). A bill made on the portal by hand can be recorded by number (fallback).
- `GET /eway-bills/pending` lists delivered bills over the threshold with no live bill;
  `POST /eway-bills/batch` makes many, each succeeding or failing alone.
- E-invoice: only when `einvoice_enabled` and the buyer has a GSTIN. The IRN, acknowledgement
  and QR print on the A4 bill; cancel within 24 hours, owner only. Credit and debit notes carry
  no IRN yet.
- Running costs: the GSP's price per bill is unknown (GAP_ANALYSIS open question).

**Built (Milestone 11):** `attachment`, `supplier_scheme`; `purchase_line` and `sales_line` gain
`weight_variance_pct`, `weight_flagged`, `weight_note` (and `slip_weight` on sales).

- Weight check (B14, G20): on a purchase line, billed against received quantity; on a sale line,
  billed against an optional slip weight. Above `weight_variance_pct` the line is flagged and
  saving needs a note (409 `WEIGHT_NOTE_REQUIRED`, field `lines[i].weight_note`). The shortage
  value (at the supplier's bill rate) is owner-only. A slip does not change the billed quantity (G30).
- Attachments (B17): weighbridge slips, delivery proof and other papers on purchases, bills and
  trips. Photos (JPEG, PNG, WebP) and PDF only, decided from the bytes, up to `MAX_UPLOAD_MB`
  (8), at most 20 a document, stored under a generated key behind `services/storage` (a folder,
  `STORAGE_DIR`), checked by SHA-256 on every read, never deleted. Counter staff: their own shop's
  purchases and bills; trips owner only (accountant reads).
- Supplier schemes (B15): item or category, a target in the base unit, a period and a rebate
  rule (percent of goods bought, rupees per unit, or flat). Progress is calculated from purchases
  in the period less debit-note returns (never stored); alert at 80% to the owner. When the target
  is met the owner books the rebate once as a debit on the supplier's payable (G29).

**Built (Milestone 12):** `daily_closing` (the cash drawer is part of it, so there is no separate
`cash_drawer` table).

- Daily closing per shop and day (B12, G17): figures from the day's bills, credit notes and
  receipts (cash, UPI, bank), cash paid out, items sold and the first and last bill numbers.
  The drawer is opening cash (the last count; entered by hand for a shop's first closing) plus
  cash received less cash paid out; the counted cash is typed in and any difference needs a note
  (409 `CASH_NOTE_REQUIRED`). The PDF carries no cost or profit, so staff can close their own shop.
- The PDF is saved date-wise (`closing/<shop>/<yyyy>/<mm>/<date>.pdf`) to storage: a local folder
  or an S3-compatible bucket (`STORAGE_PROVIDER`). If saving fails the day is not closed.
- Day lock: once closed, bills, purchases, payments, credit and debit notes, transfers, stock
  count posting and trips dated on that shop-day are refused (409 `DAY_CLOSED`); other shops and
  days are untouched. Only the owner reopens a day, with a reason (audit `override` event); it can
  then be closed again (the PDF is replaced and `times_closed` counts).
- Today: items in stock, what customers owe, what we owe (not for counter staff), sales today,
  profit today (owner only); counter staff see their own shop's sales.
- Profit (owner): sales less returns, less average cost (or the linked supplier cost for direct
  sales), less freight shared over a bill's lines by value; by item, customer or site, up to a year.
- Sales by customer segment (owner, accountant): monthly bars for a financial year, net of returns;
  customers without a segment fall under "No segment".

**Built (Milestone 13):** `gstr2b_import`. All return figures are rebuilt from issued documents on
each request, so they always agree with the books.

- GSTR-1 for a month: B2B (buyer GSTIN), B2CL (unregistered, between states, over ₹1,00,000),
  B2CS (all other B2C, by supply type, place of supply and rate, net of returns on those bills),
  CDNR (credit notes to registered buyers), CDNUR (credit notes on B2CL bills), HSN summary (net
  of returns, GST quantity code from the unit), document series summary with any missing numbers
  (there should never be any). Download as the portal's offline-tool JSON or as an Excel workbook
  with one sheet per table. `gt` and `cur_gt` (turnover) are left 0 for the accountant to fill.
- GSTR-3B figures: 3.1(a) sales at a rate net of credit notes, 3.1(c) sales at 0%, 4(A) input tax
  on the month's purchases (heads from supplier state against the shop's), 4(B) input tax taken
  back on debit notes, the input tax the uploaded 2B shows, and tax to pay per head. Reverse
  charge, imports, interest and late fees are not modelled.
- GSTR-2B: upload the portal's JSON or a simple CSV (`gstin, supplier, invoice_no, invoice_date,
  taxable, igst, cgst, sgst`). The newest upload for a month is kept (older ones stay for the
  record). Our purchase bills (from suppliers with a GSTIN, the month and the two before it) are
  matched by GSTIN and bill number (case, spaces and punctuation ignored); amounts within ₹1 count as
  equal. Results: matched, amounts differ, in books not in 2B, in 2B not in books.
- Owner and accountant only; the accountant can upload 2B files.

**Built (Milestone 14):** no new business tables. Database triggers `*_no_delete` and `*_no_edit`
on issued documents (ADR 0010).

- Issued documents (bills, credit and debit notes, payments, transfers, e-way bills,
  e-invoices, closings, attachments, 2B imports) cannot be deleted, and the figures of bills,
  notes, payments and attachments cannot be edited; only `updated_at` and `updated_by` move.
  Purchases were in this list until migration 0046: the owner may now edit or delete them
  (Milestone 4 notes).
- `python -m app.scripts.verify [--full]`, `POST /system/verify` and Settings, System: integrity
  checks listed in the ADR. `GET /system/status` (owner): database version, newest backup age
  (fails over 30 hours), file storage, e-way provider, shops whose previous day is not closed.
- Backups: dump plus files archive, off-site copy script, restore drill, restore script that also
  restores files and runs the check. `python -m app.scripts.reset_password <user>` for a forgotten
  owner password, from the server only.
- Every route needs a sign-in (except sign-in, refresh, logout and the health checks); API
  answers are `Cache-Control: no-store`.
- Operations documents: [RUNBOOK](RUNBOOK.md), [GO_LIVE](GO_LIVE.md).

**Built (FM1, finance review F1, F2, F6):** `expense_category`, `cash_entry`;
`shop_settings.expense_approval_limit` (default ₹5,000). See
[FINANCE_REVIEW.md](FINANCE_REVIEW.md).

- Cash book: vouchers `<location>V/<FY>/<seq>` for an expense (with a head), cash taken to the
  bank, cash brought from the bank, the owner's drawing or capital. Mode cash, UPI or bank;
  deposits and withdrawals are always cash. Vouchers are permanent (triggers); a mistake is
  undone by an owner's reversal voucher dated today, which points at the original.
- Counter staff record expenses and bank deposits at their own shop, dated today; an expense
  above the limit needs the owner's PIN (`expense` approval). The owner records everything and
  may back-date; closed shop-days refuse vouchers (G17). The accountant reads.
- Reading the cash book: one day, a calendar month, a financial year (April–March), any from–to
  range, or everything (`all_time`, from the first voucher to today). Totals for the period plus
  the same totals per calendar month (`months`, `domain/finance.monthly_cash`), so the months
  add up to the period. Looking at one day files a new voucher on that day; longer views file it
  today.
- Daily closing: cash in = cash receipts + cash from the bank + owner's capital; cash out = cash
  paid to parties + cash expenses + deposits + drawings. A normal day closes with no difference.
- Expense heads have a nature: fixed, variable or interest (defaults seeded, owner edits).
- Profit and loss per calendar month (owner): net sales, COGS, freight, gross profit, expenses
  by head, EBITDA, interest, net profit, contribution and break-even sales
  (`domain/finance.py`). Nothing is stored; with no data it says "Not enough data yet".
- KPI catalogue (`domain/kpi_catalogue.py`, `GET /kpis/definitions`) drives the names,
  formulas and "what this means" lines in the app.
- Today shows net sales excluding GST and returns (was the GST-inclusive bill total).
- One shop and the godown by default (`SEED_SHOPS=2` for two); shop pickers hide while there
  is one shop and appear when a second is added.

**Built (FM2, finance review F3, F15):** `stock_adjustment`, `stock_adjustment_line`;
`stock_ledger.reason`; `shop_settings.adjustment_approval_limit` (default ₹10,000) and
`itc_reverse_shortages` (default on, accountant to confirm).

- Stock adjustment documents `<location>A/<FY>/<seq>`, one reason each: breakage, rust or
  damage, theft, free sample, weighbridge loss (stock out), weighbridge gain (stock in), count
  correction (either way, per line). Lines move stock at the weighted-average cost
  (`ref_type = stock_adjustment`); out lines cannot take stock below zero (B13). Documents
  and lines are permanent (triggers); a mistake is fixed by another adjustment.
- Every adjustment ledger row carries its reason (a CHECK allows a reason only on adjustment
  rows). Posting a stock count now writes `count_correction`; counts posted before FM2 have no
  reason and are read as count corrections. No existing ledger row is changed.
- Counter staff adjust their own shop, today only; above the limit (gross value of all lines)
  they need the owner's PIN (`stock_adjustment` approval). The error never shows the value.
  The owner adjusts any place and may back-date into open days. The accountant reads.
- Values, totals by reason and ITC are owner-only on the adjustments screen.
- ITC to reverse (owner, accountant), per month from the ledger: goods lost, stolen, damaged or
  given as free samples (s.17(5)(h)) always; count and weighbridge shortages when
  `itc_reverse_shortages` is on. Value at average cost × the item's GST rate. Advisory for
  GSTR-3B 4(B)(1): the 3B figures are not changed, and the accountant splits it into heads.
- Profit and loss: gross profit and contribution are after stock lost (adjustments and counts,
  less gains) (`domain/inventory_analytics.py`).
- Deferred: write-down to realisable value (value without quantity) moves to FM6 with NRV.

**Built (FM3, finance review F4, F24 in part):** `sales_line.list_rate`,
`sales_line.rate_override_reason`; `rate_source` gains `override`.

- A price typed on a bill (`rate_override`, owner, or counter staff with the owner's PIN
  approval) is saved with `rate_source = override`, not `market`. A reason is required: the
  bill is refused with 409 `OVERRIDE_REASON`, and a CHECK refuses an override line without a
  reason, so no route round the service can save one. A reason is stored only on overrides.
- Every new line keeps `list_rate`: what the system would have charged (the customer's rate, else
  the market rate on the bill date), per base unit, excluding GST. Bills issued before FM3 have
  it blank and are never edited, so their effect shows as "no rate to compare with".
- The printed bill is unchanged: it shows the rate, never how it was chosen (tested by comparing
  the bill HTML of a typed and a board-priced bill).
- Price overrides report (owner only, per month and shop): rupees given away = (list rate −
  billed rate) × base quantity per override line (`domain/finance.override_effect`); cuts and
  raises are shown apart; discount leakage = cuts + bill discounts; price realisation = billed
  value ÷ list value on hand-priced lines. By person means the user who saved the bill. KPIs
  `discount_leakage` and `price_realisation_pct` (owner only) are in the catalogue.
- The rest of F24 (realisation on every line, per item and customer) stays in FM7.

**Built (FM4, finance review F5):** `tally_ledger` (the accountant's ledger names, one row per
changed purpose, plus `company`); audit action `export`.

- Tally day-book export for a date range (at most 366 days), owner and accountant only
  (`domain/tally.py`, `services/tally.py`). Each issued document becomes one balanced voucher
  (debits equal credits, or the export is refused): bills (Sales), credit notes, supplier bills
  (Purchase), debit notes, receipts and payments (Cash for cash, Bank for UPI and transfers),
  cash-book entries (expenses are Payments, bank deposits and withdrawals are Contras, drawings
  and capital are Payments and Receipts; a reversal is posted the other way round), and
  supplier rebates and freight as Journals. Opening balances are not exported: Tally carries its
  own. Stock is not exported: Tally holds accounts only, no items.
- Bills post party, Sales, CGST, SGST or IGST and round off; purchases post Purchases (supplier
  payable less input tax, so charges on the supplier's bill sit there), input tax and the supplier.
  Input tax per head is worked out the same way as GSTR-3B.
- Ledger names are settings (`GET/PUT /tally/ledgers`), with defaults the accountant confirms:
  Sales, Purchases, Output and Input CGST, SGST, IGST, Round off, Cash, Bank, Owner's Drawings,
  Owner's Capital, Rebate Received, Freight; the company name defaults to the shop's legal name.
  Two ledgers may not share a name. Party ledgers use the party's name; expense heads use the head
  names. The file starts with the ledger masters (optional) so Tally finds every ledger a voucher
  uses, then the vouchers, each with a GUID built from type and number so a second import of the
  same file adds nothing.
- Checks, shown before the download and enforced by it (409 `EXPORT_MISMATCH`): the change in what
  customers owe and what we owe equals the change in the dues reports (party ledger, opening rows
  excluded); and, for ranges of whole months, sales taxable value and output tax equal GSTR-1, input
  tax equals GSTR-3B 4(A) less 4(B).
- Every export is audited. Real Tally has not been tried: the accountant imports one month into a
  test company before relying on it (docs/GAP_ANALYSIS.md).

**Built (FM5, finance review F7, F8, F9, F28):** `bad_debt_writeoff`; party ledger ref `write_off`;
number series `W`; `shop_settings.provision_pct_*` (not yet due 0, 1-15 days 1, 16-30 days 2,
31-60 days 10, over 60 days 50; accountant to confirm).

- Working capital for a calendar month, owner only (`GET /reports/working-capital`). Averages are
  of the balance at the end of the day before the month and at its end (today for this month).
  Stock at cost is replayed from the stock ledger as at each date. Receivables and payables are
  summed per party; a party in credit counts as an advance, not a negative due. DIO = average stock
  ÷ COGS x days; DSO = average receivables ÷ credit sales x days (credit sales = bills less what
  was paid with the bill, GST included); DPO = average payables ÷ purchases (net of debit notes);
  advance days = average supplier advances ÷ purchases; CCC = DIO + DSO + advance days - DPO from
  the days as shown (1 decimal). A day count is blank when there is nothing to divide by. With
  fewer than 7 days of bills in the month nothing is calculated: "Not enough data yet".
- Cash tied up = stock + receivables + supplier advances at month end. Working capital = that
  less payables; it leaves out cash and bank balances until bank statements are imported (FM7).
  Collection efficiency = collections ÷ (opening receivables + credit sales), where collections
  exclude money taken with the bill. Inventory turnover = COGS ÷ average stock (per month).
- Receivables aged from each bill's due date (`GET /reports/receivables`, owner and accountant):
  not yet due, 1-15, 16-30, 31-60 and over 60 days late; opening balances are due the day they
  start. Per customer: overdue, days late, credit used (outstanding ÷ credit limit; blank without
  credit), days to pay over the last 90 days, last payment. The provision (each bucket x its
  percentage) is owner only and is a report, not a booking: the P&L is not changed by it. The
  existing dues report (aging from the bill date) is unchanged.
- Bad-debt write-off (`POST /write-offs`, owner only): customer, shop, amount no more than the
  customer owes (409 `WRITEOFF_TOO_MUCH`), reason. It credits the receivable account (so the
  oldest bills clear first), has no GST effect and is not a credit note: GSTR-1 and GSTR-3B do not
  change. It is permanent (triggers) and numbered `<shop>W/<FY>/<seq>`. It comes off net profit
  in the month it is written off (`bad_debts` on the P&L; not in EBITDA, contribution or
  break-even). A customer who pays later makes an ordinary receipt. The Tally export posts it as a
  Journal: Dr "Bad Debts Written Off", Cr the customer.
- Integrity check "Cost of goods" (F28): for last month and this month, opening stock + purchases
  (bills) - cost of goods sold (bills, not direct sales) + other stock moves (ledger) must equal
  the stock ledger's closing stock, within 0.01% of what moved (minimum ₹10) for unit-cost
  rounding. Also checks write-offs against the party ledger and write-off numbers for gaps.
- Metrics explained (owner): `/metrics`, built from `GET /kpis/definitions`.
- Deferred: bank and cash balances in working capital (FM7); booking the provision; reversing a
  write-off (a later payment covers it).

**Built (owner request R5):** stock dashboard, `GET /stock/dashboard` and the Stock → Dashboard
tab. Active items in stock, by place and by category; active items with no stock; items at or
below their reorder point (FM6 analytics, once there is enough sales history). The owner also
sees the stock value, the dead stock (no movement for 180 days) and the value per place and
category, at the weighted-average cost (`domain/stock_dashboard.py`). Everyone else sees counts
and quantities only (B4).

**Built (FM6, finance review F10 to F14):** `stock_writedown`, `stock_writedown_line`; stock ledger
ref `stock_writedown`; number series `N`; `item.lead_time_days`, `item.safety_days`,
`party.lead_time_days`; `shop_settings.default_lead_time_days` (7), `default_safety_days` (2),
`fsn_fast_min_days` (15), `nrv_selling_cost_pct` (0), `nrv_writedown_enabled` (on; accountant to
confirm AS 2).

- Analysis (`GET /inventory/analytics`, owner): per item, rebuilt from the stock ledger. Movement
  means a purchase, sale or return (and opening stock); adjustments, count corrections, transfers
  and write-downs never count, so a theft entry cannot make dead stock look alive. Aging buckets
  0-30, 31-90, 91-180, over 180 days since the last movement, at cost. FSN: fast when it sold on
  at least `fsn_fast_min_days` of the last 90 days, slow when on at least one, else non-moving.
  ABC on the cost of what sold in 90 days: A while the share of items ranked above is under 80 %,
  B under 95 %, then C; items with no sales get no class. Average daily sales = quantity sold in
  the last 30 days ÷ 30; cover = on hand ÷ that; reorder point = daily x lead days + daily x
  safety days (1.2 t x 7 + 1.2 t x 2 = 10.8 t); an item is reordered when on hand is at or below
  it. Lead time comes from the item, else the supplier of its last purchase, else the shop;
  safety days from the item, else the shop. With fewer than 30 days since the first bill or
  purchase, classes, speed, cover and reorder points are blank and the page says "Not enough data
  yet (needs 30 days)". Not built: safety stock from demand variation after 90 days.
- Cement by age (`GET /inventory/fifo-age`, owner): for cement items, each day's receipts less
  sales and losses taken oldest first, shown by age (0-30, 31-60, 61-90, over 90 days). An
  estimate: there are no lots until FM10.
- Stock value (`GET /inventory/nrv`, owner and accountant): market rate on the rate board less
  `nrv_selling_cost_pct` is the net realisable value; loss = (average cost - NRV) x quantity when
  positive, never a gain; holding gain or loss = (last purchase landed cost - average cost) x
  quantity. Items with no rate show no NRV: nothing is guessed.
- Write-down to NRV (`POST /inventory/writedowns`, owner only, behind `nrv_writedown_enabled`):
  a permanent document `<shop>N/<FY>/<seq>` for chosen items. It writes the stock out at the old
  average and back in at the NRV at every place, so the average becomes the NRV, no quantity moves
  and no stock adjustment or input tax is involved (ITC to reverse is unchanged). It is not
  movement for FSN or aging. The loss is `write_downs` on the P&L, off net profit (not gross
  profit, EBITDA or break-even). Refused: no market rate (`NO_MARKET_RATE`), not worth less than
  cost (`NOTHING_TO_WRITE_DOWN`), switched off (`WRITEDOWN_DISABLED`). A further fall is a new
  document. Cost of goods check and ledger checks include write-downs. Not exported to Tally,
  which holds accounts only: the accountant values closing stock from the Stock value report.
- Weight shortages (`GET /inventory/shrinkage`, owner and accountant): purchase lines where the
  weighbridge showed less than the bill, by supplier (share of the value billed, rupees) and as a
  claims list; shortage value = goods value x (billed - received) ÷ billed. 90 days by default.

**Built (FM7, finance review F16, F17, F18):** `bank_account`, `bank_statement`,
`bank_statement_line`; `shop_settings.locked_through`, `bank_match_days` (3),
`exception_round_amount` (₹1,000), `exception_count_days` (2), `exception_returns_count` (4),
`exception_returns_days` (30), `exception_cash_near_pct` (80), `exception_shortage_count` (3).

- Period lock (`PUT /period-lock`, owner): `ensure_day_open` (every service that dates a
  document) first refuses any date on or before `locked_through` with 409 `PERIOD_LOCKED`; bad-debt
  write-offs and rebate booking, which had no day check, now check the lock too. Reopening (an
  earlier date, or none) needs a reason; each change is an audit event (`period_lock`) with
  from, to, reason. The settings form never carries the lock. Opening balances are not locked.
  Accountant to confirm whether to lock after GSTR-1 or after GSTR-3B. A month-end checklist
  (days closed, GSTR-2B imported, bank reconciled, exceptions) is advice only.
- Bank statements: any bank's CSV; the header row is found by column names (date, narration,
  reference, debit or withdrawal, credit or deposit, balance), dates as dd/mm/yyyy, dd-mm-yy,
  yyyy-mm-dd or dd-Mon-yyyy, commas in amounts allowed. One bad row refuses the whole file and
  names the lines. The same file twice is refused; rows already held from an overlapping file are
  skipped (counted per identical row, so two real equal rows both stay). Statements and lines are
  permanent (triggers). Owner and accountant upload; only the owner adds accounts.
- Matching is not stored: it is worked out when read (`domain/controls.match_statement`). A line
  pairs with at most one entry of the same direction and amount within `bank_match_days`;
  references are paired first (a UPI or bank reference of 4 or more characters found in the
  narration), then the nearest date. Entries considered: receipts and supplier payments by UPI
  or bank, cash deposits and withdrawals, and expenses, drawings and capital paid by UPI or
  bank. A voucher and its reversal are both left out. With several bank accounts the line is
  matched against all entries (entries do not name an account). Left over on each side:
  lines with no entry, and entries not on the statement.
- Exception report (owner, `domain/controls`, `services/exceptions`): round-number adjustment
  (value of all lines at average cost is a multiple of the step, at least one step); adjustment 0
  to N days before a stock count at the same place; N or more credit notes to one customer inside
  M days; entries (bills, receipts, vouchers, adjustments) dated at least a day before they were
  keyed in (IST); cash from one customer in a day at or above the given % of the cash limit; N or
  more purchase lines in 90 days where the weighbridge showed less than billed. Thresholds are
  settings; zero switches a rule off. Nothing is stored.
- Audit-log screen (owner): filters by record kind, action, user and dates, with before and after.
- KPIs `bank_unmatched_lines`, `bank_not_received`, `bank_statement_balance` (owner and
  accountant) and `exceptions_flagged` (owner).
- Not built: price realisation per item, customer and user on every line (the rest of F24);
  month-end snapshot; matching to a named bank account; reading PDF or Excel statements.

**Built (FM8, finance review F19, F29):** no new tables or settings; two reports.

- Profit cuts (`GET /reports/profitability`, owner; `services/profitability.py`): for a calendar
  month and optional shop, grouped by brand (blank brand is "No brand"), shop, user (who saved the
  bill; a credit note follows its bill), item or customer. Built from the same lines as the profit
  and loss (`services/reports._lines`: sold lines, credit-note lines as negatives, drop-ship cost
  from the link), with each bill's freight shared over its lines by taxable value
  (`reports.freight_shares`). Quantity: items whose base unit is kg are counted in tons
  (`finance.tons`), everything else in its base unit apart, so profit per ton uses only the lines
  sold by weight and profit per bag only the others. Rows add up to gross profit before stock
  lost (breakage, theft, shortages belong to no bill); the foot subtracts it once and equals the
  P&L gross profit for the same month and shop (asserted for every cut and for each shop in
  tests). `contribution_per_ton` (net sales - COGS - freight - variable expenses - stock lost, over
  tons) is shown only when every sale was by weight; otherwise `null` with a note, because a
  business-wide per-ton figure over mixed units would mislead. No quantity gives `null`, not 0.
- Profit and loss fix: freight now counts only bills sold in the month, so a credit note for an
  older bill no longer charges its freight twice.
- ITC at risk (`GET /gst/itc-at-risk`, owner and accountant): bills from suppliers with a GSTIN in
  the books (this month and the two before) are matched with `gstr.reconcile` against the latest
  GSTR-2B imported for the month and the two before it. In books, not in 2B = `missing_in_2b`
  (the bill's whole input tax); amounts differ = the books tax less the portal tax where positive.
  The two are shown apart and added for `at_risk_total`. An older bill is judged only if its own
  month has a 2B. Bills from suppliers with no GSTIN can never be in 2B and are shown as a note,
  not added. With no GSTR-2B for the month: `has_2b: false`, "No GSTR-2B imported for this month",
  no figure. The GST payable estimate is the GSTR-3B net payable for the month (to date while the
  month is open) due on the 20th of the next month, with the payable if the at-risk input tax
  cannot be claimed.
- KPIs `profit_per_ton`, `contribution_per_ton` (owner only), `itc_at_risk` and
  `gst_payable_estimate` (owner and accountant).
- Not built: profit cut by segment, a trend across months, a debit-note adjustment of the at-risk
  figure.

**Built (FM10, finance review F25, F26):** `purchase_order`, `purchase_order_line`,
`goods_receipt`, `goods_receipt_line`, `sales_line_lot`, `lost_sale`; `purchase.purchase_order_id`,
`purchase.match_approval_id`, `purchase_line.mfg_week` and `mfg_year`; number series `O` (order) and
`G` (receipt); approval action `po_mismatch`; `shop_settings.po_qty_tolerance_pct` (1) and
`po_rate_tolerance_pct` (0.5). FM9 (forecast and rebate accrual) was dropped by the owner.

- Orders (`services/orders.py`, owner places them; they carry rates). Order, receipt, lot and
  lost-sale rows are permanent (triggers); a mistake is a new document. A goods receipt records
  what arrived (counter staff, their shop, today; the owner may back-date) and moves no stock:
  stock enters with the supplier's bill, as before. Order status is read, not stored: open until
  every line is received, received until every item is billed, then billed.
- Three-way match (`domain/orders.match_line`): for each item, billed (this bill and earlier bills
  on the order) must not exceed goods received, nor ordered, by more than the quantity tolerance,
  and the bill rate per base unit must not exceed the order rate by more than the rate tolerance;
  an item not on the order, or a bill before anything is received, is an exception. Billing less,
  or a lower rate, is fine. A zero tolerance means exactly. Out of tolerance: 409
  `MATCH_EXCEPTION` for a counter user (owner approval `po_mismatch`, one use, 10 minutes, the
  message carries no rupee value); the owner may save it, and it shows in the report as "entered
  by the owner". Supplier and shop must match the order.
- Match report (`GET /reports/match-exceptions`, owner): computed when read against the goods
  received so far, so a late receipt clears an exception. PPV = (bill rate - order rate) x
  quantity billed per line, totalled over every line checked (KPI `ppv`, owner only).
- Cement lots (`services/lots.py`, `domain/orders.fifo_pick`) - the smallest version, built without
  the owner's answer on whether the week is printed on the bag (FINANCE_REVIEW section 7, question
  6): the week and year on a purchase line are optional and for cement only (409 `LOT_ONLY_CEMENT`,
  `BAD_LOT` for a week that does not exist or is after the bill date). A cement sale takes the
  oldest lot first and records the lots on the sale line (`sales_line_lot`). A delivery without a
  week is ordered by its bill date (the fallback). Stock the lots do not account for (opening
  stock, customer returns, transfers in) is treated as older and is sold first; if less is on hand
  than the lots hold, the missing quantity comes off the oldest lots. Costing is unchanged (one
  weighted-average cost); the bill PDF is unchanged; the lots show on the invoice screen.
  Transfers carry no lot, and a lot is kept per shop of the purchase.
- Batch numbers (owner request R6): any purchase line may carry the supplier's batch, lot or heat
  number (`purchase_line.batch_no`, optional, up to 40 characters). Lots now apply to every item,
  not only cement: every sale takes the oldest lot first and records it in `sales_line_lot`. A
  lot reads "Batch H-2231" (with the week for cement when both are given), else the week, else
  the receipt date. The batch numbers a bill line took print under its description on the A4
  bill. Costing is still the one weighted-average cost.
- Lost-sales log (`services/lost_sales.py`), also the smallest version, built without the owner's
  answer on whether counter staff will log (question 7): item, quantity (any unit of the item),
  optional note, shop and user; counter staff log for their own shop, dated today; the owner may
  back-date. The market rate on the day is stored with the entry so the owner sees its value
  (counter staff and the accountant never do; the accountant has no access). Fill rate per item
  = quantity supplied (all bill lines in the month) ÷ (supplied + logged), and a line count
  (bill lines ÷ bill lines + entries) that works across units. KPI `fill_rate` (owner and counter).
- Screens: Purchases, Purchase orders; "Against order" and week-made boxes on a purchase; Reports,
  Order matches; Stock, Lost sales (and a link on the bill screen).
- Not built: order cancellation or change (an order is permanent; place another), a GRN that moves
  stock before the bill, matching a bill to several orders, lot-level stock report, TMT heat
  numbers and test certificates, and PPV against the last purchase rate (the dropped FM9).

**To build** (milestone in brackets):

| Group | Table | Key columns |
| --- | --- | --- |
| Items [2] | `item` | name, category, brand (G8), hsn (8 digits), gst_rate, base_unit, size, grade, weight_per_piece_kg (G7), diameter_mm, thickness_mm (pipes), min_margin, is_active |
| Items [2] | `item_unit` | item_id, unit, factor_to_base, whole_only |
| Prices [5] | `market_rate` | item_id, rate, effective_date, entered_by |
| Prices [5] | `customer_rate` | party_id, item_id, rate, valid_from, valid_to |
| Prices [5] | `item_margin` | item_id, margin_per_base_unit (owner only) |
| Parties [2] | `party` | name, type (customer/supplier/both), segment (retail/contractor/bulk), gstin, state_code, address, phone, credit_allowed, credit_limit, credit_days |
| Parties [2] | `site` | party_id, name, address, state_code, gstin or "URP" (G13, G22) |
| Parties [3] | `opening_balance` | party_id, site_id, amount, as_of |
| Purchase [4] | `purchase`, `purchase_line` | supplier_id, location_id, bill_no, bill_date, mode (stock/direct), status; line: item_id, qty, unit, rate, gst_rate, weight_billed, weight_received, unit_cost |
| Purchase [4] | `cost_component`, `purchase_cost` | name, basis (per_ton/per_base_unit/per_trip/flat), default_amount; line_id, component_id, amount |
| Stock [4] | `stock_ledger` | item_id, location_id, qty_in, qty_out, unit_cost, ref_type, ref_id, entry_date — **append-only** |
| Stock [4] | `stock_transfer`, `stock_count`, `stock_count_line` | from/to location, item, qty; count sessions and variances |
| Sales [6] | `sales_invoice`, `sales_line` | number, financial_year, location_id, party_id, site_id, bill_to, ship_to, place_of_supply, supply_kind, supply_type (B2B/B2C), invoice_date, due_date, totals, round_off, pending_balance_at_billing, idempotency_key (G19); line: item, qty, unit, rate, rate_source, discount, taxable, cgst/sgst/igst, fulfilment_source |
| Money [7] | `payment`, `payment_allocation` | party, site, location, amount, mode, reference, date, idempotency_key; allocation to invoice or purchase |
| Money [7] | `approval` | action, document, reason, requested_by, approved_by (G18) |
| Projects (B19) | `project` | name (unique per company), party_id, site_id (both RESTRICT), contract_value ≥ 0, start_date, end_date (≥ start), on_hold, completed_on, notes; row-level security as every business table |

Derived views: `v_stock` (qty per item per location, company-wide average cost),
`v_party_ledger` (receivable/payable per party and site, aging 0–30/31–60/60+),
`v_scheme_progress`.

## 5. Core logic

All maths lives in `backend/app/domain/` as pure functions with unit tests
(`tests/unit/test_domain.py`). Worked examples there are the acceptance numbers.

1. **Landed cost** (B1, B2, G1). 10,000 kg TMT at ₹55/kg, unloading ₹250/ton, weighbridge ₹150,
   transport ₹4,000 → goods ₹5,50,000, charges ₹6,650, cost ₹55.6650/kg. A 1% weighbridge
   shortage raises the unit cost; it does not hide inside stock value.
2. **Weighted-average stock** (G6). On stock-in: `new_avg = (q·avg + q_in·c_in) / (q + q_in)`.
   Stock-out uses the current average. One average per item for the whole business; quantity
   per location. Returns restock at the original sale cost.
3. **Price resolution** (B3). Customer rate active on the bill date → else latest market rate on
   or before it → else blocked. Staff see only the result.
4. **GST** (G3, G5). Place of supply = ship-to site state, or the shop's state for counter pickup.
   Same state as the shop → CGST + SGST (half each, so they are always equal); else IGST.
   Tax is rounded per line to paise, half-up. The invoice total is rounded to the rupee with a
   visible round-off line. Rates are stored excluding GST unless `rates_include_gst` (G2).
5. **Credit check** (B8). Runs only on the unpaid part of a bill. Violations:
   `CREDIT_NOT_ALLOWED`, `CREDIT_LIMIT_EXCEEDED`, `OVERDUE_INVOICES`. The API answers 409 with
   `requires_owner_approval: true`; the owner approves with their PIN (G18).
6. **Payment allocation.** Oldest unpaid invoice first unless the user picks invoices. The
   remainder stays as an advance on the account (G21). Supplier advances work the same way.
7. **Drop-ship** (B10). A direct line links to a purchase line in mode `direct`; no stock rows.
   The invoice ship-to is the customer site; the e-way bill carries the site GSTIN or "URP" (G13).
8. **Returns** (B11). Within the window: credit note, GST reversed, stock-in at original cost,
   customer balance reduced. Outside: owner approval.
9. **Weight check** (B14). `variance% = |actual − expected| / expected × 100`; above the setting
   it flags, shows the shortage in kg and rupees, and needs a note.
10. **Numbering** (B16, G4). One counter per location × document type × financial year,
    incremented by an atomic upsert in the same transaction that saves the document. Format
    `<location code><series>/<FY>/<5 digits>`, e.g. `S1/26-27/00042` (invoice), `S1C/26-27/00003`
    (credit note). Location codes are 1–2 characters so every number fits in 16.
11. **Cash and e-way checks** (G13, G14). Cash from one party in one day reaching the limit
    (₹2,00,000) is blocked; ask for UPI or bank. An e-way bill is needed when the consignment
    value exceeds the inter-state (₹50,000) or state intra-state threshold (setting).

## 6. GST and compliance requirements

Confirm each with the shop's accountant before go-live; rules change.

- **Invoice content:** supplier name, address, GSTIN; number and date; buyer name and GSTIN
  (B2B); place of supply and state code; per line HSN, description, qty, unit, rate, taxable
  value, tax rate and amounts; totals with tax split, amount in words, round-off, bank details,
  vehicle number and e-way bill number where applicable; "Original for recipient" copy marks.
- **B2C** (no buyer GSTIN) is a normal tax invoice with the GSTIN left blank.
- **E-way bill:** through a GSP API from the saved invoice (Part A from the invoice, Part B
  vehicle), update vehicle, cancel within the allowed window, store the raw response; manual
  entry of a portal-generated number as fallback. Provider behind an interface.
- **E-invoicing (G12):** required for B2B invoices once aggregate turnover crosses ₹5 crore in
  any year; the same GSP should support IRN and QR. Keep `einvoice_enabled` off until the
  accountant says so.
- **GSTR-1** export (B2B, B2C, credit/debit notes, HSN summary, document series summary),
  **GSTR-3B** summary, **GSTR-2B** matching by supplier GSTIN and bill number.
- **Retention (G15):** keep accounts and records at least 72 months; no hard deletes.

## 7. API conventions

See [API.md](API.md). REST + JSON under `/api/v1`; errors `{code, message, field, request_id}`;
business blocks are 409 with a code; list endpoints take `limit`/`offset`; money is sent as a
decimal string; dates are ISO; times are stored in UTC and shown in Asia/Kolkata.

## 8. Reports (Milestone 12)

- Today (home): items and stock per item, customers owe, we owe suppliers, sales today,
  profit today (owner only).
- Daily closing PDF per shop, saved date-wise to cloud storage.
- Stock with value, dues list (weekly), aging, profit by item/customer/site.
- Sales by customer segment (retail / contractor / bulk) as a monthly bar chart, empty until
  data arrives (owner interview Q2).

## 9. Keyboard shortcuts (per user)

Every user of the company app can change their own shortcuts. **Ctrl+Shift+Alt+1**, from any
screen, opens *Keyboard shortcuts* (also in the account menu), a list of every action with its
current key, where each can be changed, put back to its default, or all restored at once.

- **What can be set:** the jump to each screen the role can open (default `Alt+<key>` as in the
  left menu) and the page's **New record** (default `Alt+N`: new bill, item, party, user,
  location). The list is in `frontend/src/shortcuts/registry.ts`.
- **Allowed keys:** Alt, optionally Shift, and one letter or digit (`Alt+N`, `Alt+Shift+7`).
  Never Ctrl or Meta, so typing in a field and the browser's own shortcuts are untouched and
  the editor's own key can never be taken. `Alt+D`, `Alt+F` and `Alt+E` are refused (the
  browser takes them). One key runs one action; the editor says which action has it.
- **Stored on the server, per user** (`user_shortcut`, `GET/PUT/DELETE /me/shortcuts`, any role,
  own rows only), so they follow the user to any device. Only changes are stored; actions the user
  never changed keep their default, including defaults added later. Both ends check the rules
  (`app/domain/shortcuts.py`, `frontend/src/shortcuts/combo.ts`). Removing a user removes their
  shortcuts. The Duolink admin console keeps fixed keys.
- **Table.** `user_shortcut` (`user_id`, `action_id`, `combo`), company-owned with both policies
  (migration 0044); one row per action the user changed, unique per user on both `action_id`
  and `combo`. It is in the preserved list of the company-data catalogue.
