# Roadmap

Build in vertical slices: each milestone ends with migration, API, tests, a working screen and a
short demo to the owner. Don't start a milestone until the previous one passes its tests.
Milestones 0–6 are the minimum for a shop that can bill and track stock; cut from the bottom
if time runs short. In Claude Code: `/milestone <n>`.

| # | Milestone | What gets built | Acceptance test | Status |
| --- | --- | --- | --- | --- |
| 0 | Foundation | Repo, Docker Compose, Postgres, FastAPI, React + TypeScript, Alembic, CI, seed, docs | `make up` starts the stack; CI green | **Done** (frontend installed and built, `package-lock.json` committed, CI uses `npm ci`) |
| 1 | Auth and setup | Users, roles, locations, settings, audit log, numbering, login screen | Counter user gets 403 on owner routes; writes are audited | **Done** (Settings, Users and Locations screens under `/settings`; role test for every route) |
| 2 | Items and parties | Item master (brand, HSN, GST, units, theoretical weight), parties, sites, Excel import | 50 items import from a sheet; bag ↔ ton conversions correct | **Done** (`feat/m2-items-parties`) |
| 3 | Opening balances | Wizard for opening stock, customer and supplier dues | Opening entries appear in ledgers and reports | **Done** (`feat/m3-opening-balances`; ADR 0006) |
| 4 | Purchase and stock | Purchase entry, cost components, supplier advance, stock ledger, transfers | Sample purchase gives the hand-calculated landed and average cost | **Done** (`feat/m4-purchase-stock`; ADR 0007) |
| 5 | Rates | Daily market rate screen, customer rates, margins (owner only) | Price resolves in order; staff API never returns cost | **Done** (`feat/m5-rates`) |
| 6 | Sales invoice | Billing screen, GST maths, sites, numbering, A4 PDF, B2C, idempotency | Totals match a manual calculation; numbers gapless under concurrent saves | **Done** (`feat/m6-sales-invoice`; concurrent test: 40 racing bills, 30 stock, numbers 1-30) |
| 7 | Credit and payments | Credit checks, owner PIN approvals, payments, allocation, ledgers, statements | Over-limit and overdue blocked; statement per site balances | **Done** (`feat/m7-credit-payments`; ADR 0008) |
| 8 | Returns and notes | 2-day returns, credit notes, purchase returns, debit notes | Return after 2 days needs owner approval | **Done** (`feat/m8-returns-notes`) |
| 9 | Drop-ship and transport | Direct fulfilment, purchase link, vehicles, trips, freight | Drop-ship writes no stock rows and shows correct profit | **Done** (`feat/m9-dropship-transport`) |
| 10 | E-way bill (and IRN) | GSP integration, Part B update, cancel, manual fallback | 50 bills in a sandbox batch succeed | **Done** with the fake GSP (`feat/m10-eway-irn`; ADR 0009). Real sandbox keys still needed to check the adapter |
| 11 | Weight and schemes | Weight fail-check, attachments, supplier schemes | Variance above threshold is flagged and needs a note | **Done** (`feat/m11-weight-schemes`) |
| 12 | Closing and reports | Daily closing PDF per shop, day lock, cloud save, Today figures, dues, segment chart | One PDF per shop per day lands in storage | **Done** (`feat/m12-closing-reports`; local folder or S3-compatible bucket) |
| 13 | GST exports | GSTR-1, 3B data, 2B matching, accountant views | Accountant opens the export without errors | **Done** (`feat/m13-gst-exports`; layouts to be checked against the accountant's sample file) |
| 14 | Hardening and go-live | Backups, restore drill, monitoring, training, parallel run on paper | Restore tested; owner signs off after a week in parallel | **Built** (`feat/m14-hardening-go-live`): backups, restore drill, integrity check, status page, runbook, go-live plan. The restore drill, off-site copy and the week of parallel running are done on the real machine ([GO_LIVE](GO_LIVE.md)) |

## Finance milestones

From [FINANCE_REVIEW.md](FINANCE_REVIEW.md); one branch and PR each.

| # | Milestone | Acceptance test | Status |
| --- | --- | --- | --- |
| FM1 | Cash book, expenses, P&L, single-shop screens | A day with cash sales, ₹2,000 cash loading labour and a ₹1,50,000 bank deposit closes with zero difference; the month's P&L shows net profit and break-even; counter gets 403 on the P&L | **Done** (`feat/fm1-cash-book`) |
| FM2 | Stock adjustments with reasons and approval, ITC reversal list | Theft above the limit needs the owner's PIN and appears in "ITC to reverse" | **Done** (`feat/fm2-stock-adjustments`) |
| FM3 | Labelled rate overrides | An owner override saves `rate_source = override` with a reason | **Done** (`feat/fm3-rate-overrides`) |
| FM4 | Tally export | The accountant imports a month's day book into Tally | **Done** (`feat/fm4-tally-export`) |
| FM5 | Working capital and receivables | Hand-worked DIO, DSO, DPO, advance days and CCC | **Done** (`feat/fm5-working-capital`) |
| FM6 | Inventory analytics and replenishment | ABC, aging, cover days, reorder point by hand | **Done** (`feat/fm6-inventory-analytics`) |
| FM7 | Controls and exceptions | Bank CSV matching, exception report, period lock | **Done** (`feat/fm7-controls`) |
| FM8 | Profitability cuts and GST health | Profit per ton by brand, shop, user; ITC at risk | **Done** (`feat/fm8-profitability-cuts`) |
| FM9 | Forecast and accruals | 13-week cash forecast; rebate accrual | Skipped (owner decision, not needed) |
| FM10 | Orders, lots and demand | PO → GRN → bill match; cement oldest week first; fill rate | **Done** (`feat/fm10-orders-lots-demand`; smallest versions of lots and the log, see SPEC) |

## SaaS milestones

Duolink hosts the ERP for many companies. One branch and PR each. Milestones 17 to 30 bring the
Duolink super admin up to the WA project's; the brief is
[prompts/SUPER_ADMIN_M17_M30.md](prompts/SUPER_ADMIN_M17_M30.md) (order and dependencies in its
section 8; migrations chain from 0030).

| # | Milestone | Acceptance test | Status |
| --- | --- | --- | --- |
| 15 | Multi-tenancy foundation: `tenant` table, company by subdomain, tenant on the session, row-level security, `--tenant` on the scripts (ADR 0011) | A second company on `beta.localhost` signs in with the same usernames, sees none of the first company's rows on any screen, and the database refuses a cross-company row | **Done** (`feat/m15-multi-tenancy`) |
| 16 | Duolink super admin on `admin.<domain>/admin`: companies, users across companies, activity, plans and limits | Create a company and sign in at its subdomain; suspend it and its users are signed out; the plan's user limit is enforced | **Done** (`feat/m16-platform-admin`; ADR 0012) |
| 17 | Super admin foundation: ADR 0013, Super Admin and Support roles, platform staff, forced password change | Support gets 403 on every write route and 200 on every read; the last Super Admin cannot be demoted (409); a temporary password must be changed first | **Done** (`feat/m17-foundation`; ADR 0013; migration 0030) |
| 18 | Company profile, onboarding form and the company page with tabs | Onboard a company in one form; a GSTIN corrected from the admin shows as done by Duolink in the company's audit log; search finds a company by GSTIN | **Done** (`feat/m18-company-profile`; migration 0031) |
| 19 | User support tools: directory filters, edit user, sessions, remove access | A reset password works once and forces a change; the last owner cannot be removed; a removed counter user's bills keep their name | **Done** (`feat/m19-user-support`; migration 0032) |
| 20 | Plans and pricing catalogue (`platform_plan`, prices) | Every company keeps its limits after the migration; deleting a plan in use answers 409; prices are decimal strings | **Done** (`feat/m20-plans-catalogue`; migration 0033) |
| 21 | Subscriptions, manual renewals, Duolink revenue, read-only on expiry | An expired company can read and export but a bill save answers 403 `SUBSCRIPTION_EXPIRED`; renewal makes it writable at once; a payment cannot be edited | **Done** (`feat/m21-subscriptions`; migration 0034) |
| 22 | Support tickets, from the company and in the admin | A counter user raises a ticket, Duolink replies, another counter user cannot see it; an expired company can still raise one | **Done** (`feat/m22-support-tickets`; migration 0035; based on the M21 branch, which is not merged yet) |
| 23 | Owner-granted support access ("Login as Company", read-only, with consent) | No grant answers 409; every write under a support token answers 403; the owner revokes and the next request answers 401 | **Done** (`feat/m23-support-access`; migration 0036; based on the M22 branch, which is not merged yet) |
| 24 | System health, notifications bell, maintenance mode, audit log with filters | Maintenance on gives 503 on company requests while the admin and health stay up, and survives a restart; health returns no secret | **Done** (`feat/m24-health-notifications`; migration 0037, a parallel branch from the M22 branch next to M23's 0036; neither is merged yet) |
| 25 | Backup and restore from the admin, including one company | Restore company A without touching company B; a corrupted archive leaves A as it was; no password in any process argument | **Done** (`feat/m25-backup-recovery`; migration 0038, based on the unmerged M24 branch, which has 0037) |
| 26 | Document numbering and company data management (as WA) | Delete quotations for A and nothing else changes; delete everything for A keeps users, settings and audit; next number must exceed the highest existing | **Done** (`feat/m26-numbering-data`; migration 0039, based on the unmerged M25 branch, which has 0038) |
| 27 | GSP and GSTIN-lookup API admin | The saved key shows only its last 4 characters anywhere; database settings win over the environment; over the daily limit answers 429 | **Done** (`feat/m27-gsp-admin`; migration 0040, based on the unmerged M22 branch; re-chained after 0039 on the integration branch) |
| 28 | Bill templates per company | A hostile template runs no script; a bill issued under v1 reprints identically after v2 is active; company A's template never prints for B | **Done** (`feat/m28-bill-templates`; migration 0041, based on the unmerged M22 branch; re-chained after 0040 on the integration branch) |
| 29 | PWA shell and "force update" | The app installs; offline shows "No connection" and saves nothing; forcing an update shows the toast without reloading an open bill | **Done** (`feat/m29-pwa-force-update`; migration 0042, based on the unmerged M22 branch; re-chained after 0041 on the integration branch) |
| 30 | Razorpay online renewal (optional, last) | A forged signature answers 400; verify and webhook in either order give one payment; an expired company can pay and is writable at once | **Done** (`feat/m30-razorpay-renewal`; migration 0043, based on the unmerged M22 branch; re-chained after 0042 on the integration branch) |

## Owner requests (October 2026)

| # | Change | Acceptance test | Status |
| --- | --- | --- | --- |
| R1 | New bill: add a customer or (owner) an item without leaving it; no shop picker for a one-shop user; vehicle only on delivery | A counter user at one shop bills without choosing the shop; a new customer is picked on the bill | **Done** (`feat/bill-quick-add`) |
| R2 | Cancel a bill (owner): a full credit note, never a delete (B16) | The cancelled bill keeps its number, shows "Cancelled", stock and dues are back | **Done** (`feat/bill-cancel`) |
| R3 | Quotation (estimate) and proforma invoice, each with its own number series, billed once | A quotation moves no stock and owes nothing; its bill is linked and a second bill is refused | **Done** (`feat/quotations`) |
| R4 | Cash book for a month, a year, any range or everything | The same entries and running balance whichever way the range is picked | **Done** (`feat/cash-book-periods`) |
| R5 | Stock dashboard | Value by place and category, low stock and slow stock on one screen | **Done** (`feat/stock-dashboard`) |
| R6 | Batch (lot) on every purchase line | A purchase line keeps its batch; the batch shows on the bill | **Done** (`feat/purchase-batches`; batch-wise stock report not built yet) |
| R7 | Print the tax invoice, proforma and quotation on the owner's Tally-style template | The PDF has the consignee/buyer blocks, details grid, tax lines, HSN summary, tax in words, PAN, bank branch and jurisdiction; a 35-line bill runs to two pages | **Done** (`feat/bill-print-layout`; no logo or CIN yet) |
| R8 | Edit and delete a purchase (owner), at any time | An edited purchase keeps its number and stock, average cost and supplier balance follow it; a deleted one takes its stock and payable away; the integrity checks stay green | **Done** (refused while its stock is used or a debit note, sold cement lot, direct sale or trip needs it; a locked GST period still applies) |
| R9 | Cancel a bill without asking a reason | One confirm cancels; the credit note reads "Bill cancelled" | **Done** |
| R10 | Item screen: no weight per piece; pipes asked in mm | The weight box is gone; a pipe asks outer diameter and wall thickness in mm | **Done** (items that already have a weight keep it) |
| R11 | Dashboard figures stay inside their cards | A crore-sized amount shrinks to fit its card | **Done** |

## UI refresh ("Site navy")

Restyle of the whole UI, from [UI_REFACTOR_PLAN](UI_REFACTOR_PLAN.md); one branch and PR per task
(`style/ui-<name>`), no change to API responses, role checks or the printed bill. T1 and T2 first;
T5–T9 in any order.

| # | Task | Acceptance test | Status |
| --- | --- | --- | --- |
| T0 | Baseline screenshots | `npm run shots` covers every module route for owner, counter and accountant, light and dark, at 1440, 1024 and 390 px | **Done** (`style/ui-baseline`) |
| T1 | Tokens and design doc | No raw hex outside `tokens.css`; every text pair ≥ 4.5:1 | **Done** (`style/ui-tokens`; contrast checked by `tokens.test.ts`) |
| T2 | Shared components | `PageHeader`, `KpiCard`, `StatusPill`, `Avatar`, `DataTable`, `TableToolbar`, buttons and fields tested | **Done** (`style/ui-components`) |
| T3 | App shell: sidebar and top bar | Every module per role, shortcuts kept, tenant name from the API | **Done** (`style/ui-shell`; adds `GET /tenant`) |
| T4 | Today dashboard | KPI row and customer dues table; counter never requests receivables or profit | **Done** (`style/ui-today`) |
| T5 | List screens | Search, status filter and URL-kept filters on every list | **Done** (`style/ui-lists`; cash book, rate board and counts picker are entry grids, left as they were) |
| T6 | Entry forms | Bill entry takes no more keystrokes than today | **Done** (`style/ui-forms`; keystrokes checked by `BillKeys.test.tsx`) |
| T7 | Reports and settings | Owner-only reports stay hidden from counter users | **Done** (`style/ui-reports`) |
| T8 | Sign-in page | Tenant name shown before sign-in | **Done** (`style/ui-signin`; `GET /tenant` is now open; since M15 an unknown, suspended or cancelled company disables the form with its message) |
| T9 | Polish and QA | No serious axe violations; printed bill unchanged | **Done** (`style/ui-polish`; `npm run qa` for axe, motion and keys; bill PDFs match `main`; there is no quotation to compare) |
| T10 | Tenant logo (optional) | Owner-only upload; needs a migration | **Done** (`style/ui-logo`; migration 0023; `GET /tenant/logo` is open; stored per company; the Duolink admin never shows it) |

## UI refresh 2 ("Buildora")

The owner's November 2026 mock-ups (`docs/design/buildora/`), planned in
[UI_BUILDORA_PLAN](UI_BUILDORA_PLAN.md); one branch and PR per task (`style/buildora-<name>`).
B1–B4 first, B5–B10 in any order, B11 last. The owner's decisions (6 Nov 2026) are in its section 10.

| # | Task | Acceptance test | Status |
| --- | --- | --- | --- |
| B0 | Baseline | `npm run shots` "before" set for every route and role | Not started |
| B1 | Tokens and design doc | `tokens.test.ts` covers every new pair; no raw hex | **Done in code** (`tokens.css`, `tokens.test.ts`); the DESIGN.md "Look" and "Tokens" sections still describe Site navy |
| B2 | Brand and art | Buildora lockup and header art, offline, decorative, dark variants | **Done** with stand-in art: lockup, mark, header, sidebar and sign-in art are inline SVG drawn in code (Duolink to replace with final art); dark variants, favicon, PWA icons, admin lockup and manifest names updated |
| B3 | Shell | Every module per role, shortcuts kept, orange active pill | **Done** (sidebar lockup, Title Case labels, orange pill, foot art, floating top bar; company name in the account menu) |
| B4 | Components | Card, KpiCard, tinted StatusPill, DataTable actions and Pager, SplitButton tested | **Partly done**: KpiCard, StatusPill, DataTable row actions and band header, `Pager` (tested), primary button. Not built: `Card`, `SplitButton`, `Breadcrumb`, roving focus on row actions (D12) |
| B5 | Sign-in | Enter alone signs in; suspended company still disables the form | **Done** (`LoginPage`; Forgot password note; no Remember me) |
| B6 | Dashboard | Counter never requests receivables or profit | **Done**: New Bill button on the dues card; project cards (Active, Completed, Needs Attention, On Hold) for owner and accountant, none requested for counter |
| B6a | Projects module (full) | Rules in SPEC first; contract value never reaches counter users; tenant RLS | **Done in code**: SPEC rule B19 (proposed by Duolink, **owner has not confirmed**), domain tests passing, migration 0045 with RLS, API, Projects screen and nav item (Alt+J). The integration test `test_projects.py` is written but **not run** (no database here) |
| B7 | Sales bills list | Paid / Partial / Unpaid from the API (`amount_due`, `payment_status`), pager | **Done in code**: domain function with unit tests passing; the integration test is written but has **not been run** (no database in the build environment); `schema.d.ts` edited by hand, regenerate it with the backend up |
| B8 | New sales bill | `BillKeys.test.tsx` at 26 keys or fewer; one tax line per rate | **Partly done**: breadcrumb, header, Customer & Bill Details title, Bill No. "Given on save", Bill Summary card on the orange band, Save & Print (two buttons, not a split button). Not done: the entry-row-plus-lines-table layout, read-only GST %, Payment Terms |
| B9 | Sales bill view | Company is the seller; Print and PDF unchanged | **Done**: `/sales/:id` with seller, bill-to, items, tax by rate, Print, Download PDF and Share (device share sheet); list View button opens it |
| B10 | Every other screen | No cost to counter users; pager where the API pages | **Done for what needed it**: shared header on every screen, tinted pills on settings, rates and opening, pager on the audit log, 16px cards. Some report tables' status text may still be plain |
| B11 | Polish and QA | No serious axe violations; printed documents unchanged | Not started |

## Already in place (Milestones 0–1)

- Backend: FastAPI app factory, settings with production safety checks, JSON logs, request ids,
  security headers, error contract, SQLAlchemy 2 models, initial Alembic migration, audit
  listener (before/after diffs with redaction), gapless numbering service, auth with rotating
  refresh sessions and lockout, users/locations/settings/audit-log endpoints, seed script.
- Domain rules with unit tests: money, financial year and numbering, GST, units, landed cost,
  weighted-average stock, pricing, credit, weight check, compliance thresholds.
- Frontend: React + TypeScript + Vite, auth provider with in-memory token and silent refresh,
  keyboard-first app shell (Alt+1–9, phone nav strip), login and Today screens, owner-only
  Settings (shop details, users, shops and godown), role guard on every module route, API types
  generated from OpenAPI, placeholders for the modules still to build.
- Tests: `app/domain` at 100% coverage (enforced in CI); every API route has a role test.
- Tooling: Docker Compose (dev and simple production with nightly backups), Makefile, CI,
  pre-commit, Dependabot, Claude Code settings, `/milestone` command, two UI skills.
