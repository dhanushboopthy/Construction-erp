# UI refresh 2: "Buildora"

Status: decisions taken by the owner on 6 Nov 2026 (section 10); not started. Follows the finished "Site navy" refresh
([UI_REFACTOR_PLAN](UI_REFACTOR_PLAN.md)); once these tasks are done, `docs/DESIGN.md` describes
this look instead.

Goal: the app looks like the four reference mock-ups below, screen for screen. Where a mock-up
shows something the ERP does not do, or does wrong, section 4 says what we build instead. Those
decisions are part of the design, not shortcuts.

## 1. Reference images

Kept in [`docs/design/buildora/`](design/buildora/). Each is 1600 × 900; measurements in this plan
are read off them at that size.

| File | Screen | Becomes |
| --- | --- | --- |
| [01-sign-in.png](design/buildora/01-sign-in.png) | Sign in to Buildora | `LoginPage` (task B5) |
| [02-dashboard.png](design/buildora/02-dashboard.png) | Project Dashboard | `TodayPage`, the layout only (B6, decision D1) |
| [03-sales-bills.png](design/buildora/03-sales-bills.png) | Sales Bills list | `SalesPage` (B7) |
| [04-bill-entry-and-view.png](design/buildora/04-bill-entry-and-view.png) | New Sales Bill, and Sales Bill view | `BillEntryPage` (B8) and a new bill view route (B9) |

![Sign-in](design/buildora/01-sign-in.png)
![Dashboard](design/buildora/02-dashboard.png)
![Sales bills](design/buildora/03-sales-bills.png)
![Bill entry and bill view](design/buildora/04-bill-entry-and-view.png)

## 2. The look

What changes from Site navy, in one paragraph: the canvas turns from cool grey to warm cream,
every screen's header gets a construction illustration (a crane and a building going up) fading in
from the right, the sidebar foot gets the same art over an orange wave, cards become rounder and
softer, status pills become soft tints with an icon in light mode too, and the product gets a
name and logo: **Duolink Buildora, Construction ERP**.

**Canvas and cards.** Warm cream canvas, a little warmer near the header. White cards, radius
16, a soft neutral shadow and no border. Inside cards, section titles have an orange outline icon
before them ("Customer Details", "Bill Summary"). Table headers sit on a cream band with radius 12
at the top corners.

**Sidebar** (about 270 px at 1600, so 256 px; the collapse widths stay). Navy, the same as now.
Top: the Buildora logo tile (orange rounded square, white bar-chart building mark), "Duolink" small
above "Buildora®" large and "Construction ERP" small. Nav rows: Lucide icon plus label in Title
Case, white; the current screen is a **filled orange pill** with rounded corners (not the lighter
navy block with a left marker). Alerts last, with a round orange count badge on the right. Foot:
line-art crane and building in slate, an orange wave across, and the tagline "Build Smarter. /
Manage Better." in white with a short orange underline.

**Top bar.** No bar of its own: the controls float on the canvas over the header art. Left, a
wide white search pill ("Search screens and actions…", a grey `Ctrl K` key cap). Right, a white
round bell button with an orange dot, then a white pill with the avatar (orange circle, white
initials), name over role, and a chevron.

**Page header.** Eyebrow in orange caps ("SALES"), title large and extra-bold (about 44 px),
subtitle in slate. Actions sit on the right under the illustration band: secondary outlined white
button with an icon, primary orange button with a plus.

**Primary button.** Orange, radius 12, white bold label and icon. On the sign-in page it is full
width with a horizontal orange gradient and an arrow-in icon. See D5 on the exact orange.

**Status pills.** Soft tint, coloured text, a leading icon: Paid (green, check), Partial (amber,
clock), Unpaid (red, circle-x). On the dashboard: In Progress (green), At Risk (amber), Completed
(blue).

**Tables.** Rows about 68 px. The first cell has a square tile (radius 10, orange tint, orange
document icon; on the dashboard a navy or orange tile with white initials) and a two-line label.
Dates have a calendar icon before them. Money is bold, tabular, with `₹` and Indian grouping.
Row actions are separate outlined square icon buttons (view, print, more). A footer row says
"Showing 1 to 5 of 125 bills" and has a pager: first, previous, numbers with the current one in
orange, an ellipsis, last number, next, last.

**Sign-in.** Full-page cream with orange waves in the top-left and bottom corners. Top-left: the
Duolink Technologies logo. Top-right: a white square theme button (moon). Left half: the Buildora
lockup (logo tile, "Duolink", "Buildora" with "ora" in orange, "CONSTRUCTION ERP" spaced caps),
the headline "Construction Materials Management, **Simplified.**" (the last word orange), a line
"Bill fast. Track inventory. Manage projects. Close on time." (see D1), four feature tiles
(Inventory, Sales & Billing, Projects, Reports) and a crane-and-building illustration at the
bottom. Right: a white card, radius 24, "Sign in to **Buildora**", the company name under it,
Username and Password with icons, Remember me and Forgot password? (D9), the Sign in button, a
hairline, "A product of **Duolink Technologies**".

## 3. Mock-up to ERP

| In the mock-up | In the ERP |
| --- | --- |
| "Duolink Buildora® Construction ERP" lockup in the sidebar | Product lockup, one component (`BrandLockup`); see D2 for where the company's own name and logo go |
| Sidebar list (it differs between the mock-ups) | `modulesFor(role)` only, in today's order, labels in Title Case: Dashboard, Sales Bills, Purchases, Stock / Inventory, Customers & Suppliers, Items, Payments, Cash Book, Daily Rates, Transport, Reports, Metrics Explained, then Alerts, then Settings below a divider for the owner. Alt shortcuts unchanged |
| "Project Dashboard", project cards and table | Today: the same card row and table layout with today's figures and the customer dues table (D1) |
| Sales Bills list with Paid / Partial / Unpaid | `SalesPage` with a new payment status from the API (D7), the e-way and cancelled states kept |
| "Quotations & Proforma" button | Link to `/sales/quotes` (exists) |
| Bill No. field showing BR-000126 | "Given on save": numbers come from `services/numbering.py` inside the saving transaction, so the screen cannot promise one (D16) |
| GST % select on the add-item row | Read-only, from the item master; the counter does not choose the rate |
| Rate typed on the add-item row | Pre-filled from the pricing preview as today (daily rate, customer rate), editable where it is today, with the same approval rules |
| Bill Summary with CGST and SGST | Totals from the API only, tax split by rate, IGST for inter-state (D4) |
| Save as Draft | Not built: bills post when saved (D8) |
| Tax invoice on screen, "From: Duolink Buildora" | Bill view shows the **company** as seller; Print and Download PDF use the existing server PDF (D3) |
| Share button | Share the bill PDF through the device's share sheet where it exists (D10) |
| Remember me, Forgot password? | D9 |

## 4. Decisions where the mock-ups conflict with the ERP

Each has a recommendation. The ones marked **Owner** are in section 10 and must be answered
before the task that needs them starts.

**D1. Projects. Decided: build the full module.** The ERP has no projects today: it sells
materials to customers and their sites (SPEC). The dashboard and the sign-in tiles show projects
with value, progress, start and end dates and a status. The owner wants all of it, so it is built
(task B6a, a new milestone with its own tables, API, SPEC rules and tests), and the sign-in
"Projects" tile and line stay. Open rules that B6a must settle in the SPEC and ask the owner about
before coding (CLAUDE.md: do not guess): what a project is (a customer's job with a site, a
contract value and dates); whether a bill is linked to a project (and whether that is optional);
what "progress" measures (billed value against contract value is the proposal); the statuses (In
Progress, At Risk, Completed, On Hold; At Risk by rule, for example behind schedule or over 100%
billed); who may see contract value (owner and accountant; never counter, as for cost).
Projects get a "Projects" nav item (new Alt key, owner and accountant), and the dashboard's "Needs
Attention" card links to the At Risk ones. Until B6a ships, B6 builds the dashboard with the
projects table hidden behind its own flag.

**D2. Brand and the company's name (Owner).** Today the sidebar shows the company's logo and name
from `GET /tenant` (ADR 0011: every company sees its own shop). The mock-ups put the product
there. Recommended: the sidebar top shows the Buildora lockup exactly as drawn; the company's name
moves to the eyebrow of the Today header (as now) and under the user's name in the user menu; the
company's logo stays on sign-in (above the form title, initials tile when there is none) and on
the bill. Drop "®" unless Duolink has registered the mark. The Duolink admin (`src/admin/`) uses
the same lockup with "Admin" under it.

**D3. The tax invoice.** The seller on a tax invoice is the company, with its GSTIN, address and
logo, never Duolink. The printed bill keeps the owner's Tally-style template (R7, rendered by the
backend) and stays byte-for-byte as it is. The on-screen bill view (B9) is a new HTML page styled
like the mock-up, built from `InvoiceOut`; Print and Download PDF call
`GET /invoices/{id}/pdf`. Amount in words comes from the API (the same `words` the PDF uses), not
from a second implementation in TypeScript.

**D4. The mock-up's GST is wrong.** Its line amounts already include GST (cement 100 × 380 =
38,000 + 28 % = 48,640; TMT 500 × 72 = 36,000 + 18 % = 42,480), and then it charges 14 % + 14 % on
their sum again, at 28 % on the 18 % item too. The right figures for those two lines are: taxable
74,000.00; CGST 8,560.00 (5,320 at 14 % + 3,240 at 9 %); SGST 8,560.00; total 91,120.00. Rules:
the line Amount column shows the taxable value or the line total, labelled as such; the summary
shows one CGST and one SGST line per rate (or IGST per rate for inter-state), then round-off, then
the total; every figure comes from the API. Use real rates from the item master in seeded data
(cement is now 18 % after the September 2025 GST change; check against the item master, not this
note).

**D5. The orange. Decided: exactly as the picture.** Primary buttons and the active nav pill are
the mock-up's orange (`#F97316`, running to `#EA580C`) with white bold labels. Cost, stated
plainly: white on `#F97316` is 2.8:1 and on `#EA580C` 3.6:1, below the 4.5:1 floor in DESIGN
principle 6, `tokens.test.ts` and the axe run in `npm run qa`. So B1 adds a named, documented
exception for exactly these pairs (white on `--color-brand-orange` and the gradient), bold labels
of 16 px or more only, and axe's colour-contrast rule is switched off for the elements that carry
the `data-brand-orange` marker and nothing else. Links, small text, pills and focus rings still
meet the floor and use `--color-accent` (`#C2410C`). If counter staff find the labels hard to
read, the fallback is navy text on the same orange (6.0:1), a one-token change.

**D6. Gradients and illustrations.** DESIGN says "no gradients". This look needs them, so the
rule becomes: gradients and illustrations only in named places (sign-in background and waves,
header art fade, primary button, sidebar foot); never behind figures, table rows or form fields;
none in print.

**D7. Payment status on bills.** `InvoiceSummary` has `grand_total` and `status` (`posted`), and
no balance. Paid / Partial / Unpaid need the amount still due per bill, which the receivables
allocation already knows. Recommended backend change in B7: add `amount_due: Decimal` and
`payment_status: "paid" | "partial" | "unpaid"` to `InvoiceSummary`, computed in the service from
the bill allocations (a domain function with unit tests: zero due, part due, fully due, credit
note against the bill, cancelled bill). The list keeps "Cancelled" (neutral) in place of the
payment pill, and "E-way bill pending" moves into the Bill No. cell as a small amber tag so one
row never carries two big pills. Status filter: All, Paid, Partial, Unpaid, E-way pending,
Cancelled. This is not cost data; counter users see it as they see the bill.

**D8. Save as Draft (Owner).** There are no draft bills: saving posts the bill, moves stock and
takes a number. Recommended: no "Save as Draft". The footer has Cancel (secondary), and a split
primary button "Save & Print" whose menu holds "Save without printing" and "Save as quotation"
(posts to `/quotes` with the same lines; check `QuotesPage` supports creating from lines first).

**D9. Remember me and Forgot password? (Owner).** Neither exists. Sessions are an in-memory
access token with a rotating refresh session. Recommended: leave Remember me out (a shared counter
PC should not stay signed in for longer); "Forgot password?" opens a short note: staff ask the
owner to reset it in Settings › Users; the owner contacts Duolink support. If the owner wants
Remember me, it becomes a backend task (a longer refresh lifetime per session) with its own tests.

**D10. Share.** Recommended: Share uses the Web Share API with the PDF file where the browser
supports files (phones, some desktop browsers); elsewhere the button reads "Copy link" only if a
signed bill link exists, else it is hidden. No WhatsApp or email sending in this refresh.

**D11. Location pill and quick actions.** The mock-up top bar has neither. The location pill is
how counter staff see which shop they are billing from, so it stays: a compact white pill left of
the bell. Quick actions move into the command palette (they are already there).

**D12. Row actions and keyboard.** `DataTable` rows are one button each so the keyboard has one
stop per row. The view, print and more buttons are extra: give each an accessible name ("Print
BR-000125"), keep them out of the Tab order on rows that are not selected (roving tabindex: Tab
from the selected row reaches its actions), and keep Up/Down/Enter as today. View = open the bill
view, Print = the PDF, More = the actions the bill panel has today (e-way bill, return, cancel,
share), each behind the same role checks.

**D13. Pagination.** The list API already pages (`limit`, `offset`, `total`). Add a `Pager`
component: 25 rows a page by default (50 and 100 on the owner's choice, kept in the URL as
`?page=&size=`), "Showing 1 to 25 of 125 bills", PageUp and PageDown change page when the table
has focus. Searching or filtering goes back to page 1.

**D14. Illustrations, offline and dark.** The mock-up art is generated raster. Production art is
redrawn as SVG (or WebP at 2× under 120 KB each), self-hosted in `frontend/src/assets/buildora/`,
`aria-hidden`, with a dark variant. The header art hides below 900 px and the sidebar art hides
when the sidebar collapses or the screen is shorter than 820 px. Crops of the mock-ups may stand
in while the art is being drawn, never in a release. Duolink confirms the right to use the art.

**D15. Dark theme.** The mock-ups are light only; dark is designed, not inverted: navy canvas
(as today), illustrations in slate line-art with the crane in light orange, waves at low opacity,
cards on `--color-surface`, pills tinted as today.

**D16. Formats.** Dates "06 Nov 2025" (one `formatDate` helper; check what the app uses now and
change it in one place). Money with `formatMoney` (Indian grouping, two decimals in lists, as in
the mock-up). Quantities three decimals as today. The customer's sub-line in tables is the
customer segment, else the site, else the phone.

## 5. Tokens (proposed)

Starting values for B1. `tokens.test.ts` gets every new pair; nothing merges below its floor.
Measured ratios are for light mode.

| Token | Light | Dark | Use |
| --- | --- | --- | --- |
| `--color-bg` | `#FFF8F2` warm cream | `#0B1220` (as now) | Canvas. Label on it 15.9:1, secondary 5.5:1 |
| `--color-bg-warm` | `#FDEEE2` | `#141C2B` | The warmer wash behind the header art |
| `--color-surface` | `#FFFFFF` | `#131D2E` | Cards |
| `--color-band` | `#F8F1EA` | `#1A2639` | Table header band, read-only fields |
| `--color-separator` | `#F0E6DC` | `#243247` | Hairlines |
| `--color-accent` | `#C2410C` (as now) | `#FB923C` (as now) | Primary button, active nav pill, links, eyebrow |
| `--gradient-accent` | `#F97316` → `#EA580C`, white bold label | `#FB923C` → `#F97316`, navy text | Primary button and active nav pill; the documented contrast exception (D5) |
| `--color-accent-bright` | `#F97316` (as now) | `#FB923C` | Decoration only: logo tile, waves, crane, badge (navy text) |
| `--color-accent-tile` | `#FFEDD5` | `rgb(251 146 60 / 16%)` | Icon tiles; accent text on it 4.5:1 |
| `--pill-good-bg` / `-fg` | `#DCFCE7` / `#15803D` (4.6:1) | tint / `#4ADE80` (as now) | Paid, In stock, OK |
| `--pill-warn-bg` / `-fg` | `#FEF3C7` / `#B45309` (4.5:1) | tint / `#FBBF24` | Partial, Near limit |
| `--pill-critical-bg` / `-fg` | `#FEE2E2` / `#B91C1C` (5.3:1) | tint / `#F87171` | Unpaid, Overdue, Out of stock |
| `--pill-info-bg` / `-fg` | `#DBEAFE` / `#1D4ED8` | tint / `#93C5FD` | Rare: "Completed"-type states only |
| `--color-total-band` | `#FFEDD5` | `rgb(251 146 60 / 16%)` | "Total Amount" band; label 15:1 on it |
| `--radius-card` | 16 px | 16 px | Cards; the sign-in card 24 px |
| `--radius-control` | 10 px | 10 px | Inputs, selects, icon buttons; buttons 12 px |
| `--text-2xl` | 2.75rem | | Page titles |
| `--sidebar-width` | 256 px | | 72 px below 1200 px as now |
| `--row-height` | 68 px | | Table rows |

Light-mode pills change from solid to tinted, so the Site navy rule "solid in light, tinted in
dark" goes. The bill total stops being a navy card: the summary is a white card with the total on
the orange band (D4, B8). Type stays Plus Jakarta Sans, self-hosted; it is close to the mock-up's
geometric sans and works offline.

## 6. Assets to produce

All in `frontend/src/assets/buildora/`, SVG unless noted, light and dark variants, decorative
(`aria-hidden="true"`, empty `alt`).

| Asset | Where | Notes |
| --- | --- | --- |
| Buildora mark | Sidebar, sign-in, favicon, PWA icons, admin | Orange rounded tile, white bar-chart building. Replaces `public/favicon.svg` and the manifest icons |
| Buildora wordmark | Sign-in lockup | "Build" navy, "ora" orange; text, not an image, so it scales and reads |
| Duolink Technologies logo | Sign-in top-left | Exists as `public/icons/duolink-mark.svg`; check it matches |
| Header art | Every app screen, top-right | Crane and building, warm fade to the canvas on the left; about 640 × 180 |
| Sidebar foot art | Sidebar foot | Line-art crane and building, orange wave |
| Sign-in art | Sign-in bottom-left | Crane and building at dusk, larger |
| Waves | Sign-in corners, sidebar foot | CSS or SVG shapes, `--color-accent-bright` |

## 7. Screens

### Shell (B3)

As section 2. Keep: `modulesFor(role)` as the only source of nav items, Alt shortcuts shown on
hover and focus, Alerts as a button with a count badge hidden at zero and read as "3 alerts",
Ctrl+K and `/` for the palette, the 3 px focus ring (bright orange on navy), collapse to 72 px of
icons below 1200 px and a pill strip below 900 px. The active nav pill is orange in both widths.

### Sign-in (B5)

As section 2 with D1, D2 and D9. Keep: username focused on arrival, Tab, password, Enter; errors
under the form; an unknown, suspended or cancelled company disables the form with its message;
the company name from `GET /tenant` under "Sign in to Buildora", "Construction ERP" if it cannot
be read. Below 900 px: the lockup and headline stack above the card; the feature tiles and art
hide.

### Dashboard (B6)

Header: eyebrow the company name in spaced caps, title "Dashboard" (the nav label changes from
"Today"; the route stays `/`), subtitle "Sales, dues and stock at a glance." KPI row: four white
cards, each with a 56 px rounded icon tile on the left (orange, green, amber or slate tint by
tone), the figure large, the label under it, and where there is one a progress bar with its % at
the right. The figures and which role sees which card do not change (DESIGN "Today"). Under them a
card titled "Customer dues" with the orange chart icon, search, the status filter and a primary
"New Bill" button in its header, and the dues table in the mock-up's row style (initials tile,
name and sub-line, owes, overdue, credit-used bar, last payment, pill, chevron). Counter users
still never request receivables or profit.

### Sales bills (B7)

Header: eyebrow "SALES", title "Sales Bills", subtitle "GST invoices, newest first." plus the
user's own new-bill key from `useComboFor` (never a fixed "Alt+N"). Actions: "Quotations &
Proforma" (secondary, `FileText`) and "New Bill" (primary, `Plus`). Toolbar: wide search ("Bill
number or customer…"), Status select with its label above, date range on the right. Table
columns: Bill No. (tile + number + e-way tag), Customer (name, sub-line), Bill Date, Amount,
Payment Status, Actions. Footer and pager per D13. Filters and page in the URL.

### New sales bill (B8)

Breadcrumb "Sales Bills › New Bill" (the first part a link). Title "New Sales Bill", subtitle
"Create GST invoice for material sales." Cards, in this order:

1. **Customer Details:** Customer (required, searchable), GSTIN and Phone read-only from the
   party. The site and ship-to fields the form has today go here too.
2. **Bill Details:** Bill No. ("Given on save", read-only), Bill Date (required), Payment Terms
   (read-only from the customer's credit days: "Immediate" or "30 days", with the due date). Shop
   and delivery fields from today's form go here.
3. **Add Items:** an entry row (item search, Qty, Unit, Rate, GST % read-only, Add), then the
   lines table (#, item, qty, unit, rate, GST %, amount, edit, delete). The stock left and the
   line notes the form shows today stay, as a sub-line under the item.
4. **Additional Details:** Narration / Notes.
5. **Bill Summary** (right of Additional Details from 1100 px, under it below): subtotal, tax
   lines per rate, round-off, the total on the orange band, then the customer's balance before
   this bill and any credit-limit warning or PIN approval as today.

Footer: Cancel, and the split "Save & Print" button (D8). Keyboard: from the item search, Tab
reaches Qty and Enter adds the line and returns to the item search; `BillKeys.test.tsx` must still
pass with no more than 26 keys for a 5-line bill. Every field error sits under its field.

### Sales bill view (B9)

New route `/sales/:id` (the list's View button and Enter on a row open it; the side panel the list
uses today goes, its actions move here and into the row's More menu). Breadcrumb "Sales Bills ›
BR-000126", title "Sales Bill - BR-000126", subtitle "View and manage invoice details.", actions
Back, Print, Download PDF, Share (D10), and the e-way, return and cancel actions under More. The
body is the invoice preview from the mock-up: company logo and name top-left, "TAX INVOICE" in
orange with Bill No., Bill Date and Due Date top-right, "Bill To" and "From" tags over the two
address blocks with GSTIN and phone, an orange-headed lines table, amount in words on an orange
tint, the totals with the total band, terms and conditions from Shop settings, and "Authorised
Signatory / for <company>". A cancelled bill shows a "Cancelled by CN-…" banner over it.

### Every other screen (B10)

Purchases, stock, parties, items, payments, cash book, daily rates, transport, reports, metrics,
settings, change password, shortcuts and the Duolink admin get the shell, header art, cards,
pills, tables and pager in the same style. No new behaviour.

## 8. Tasks

One branch and one PR each (`style/buildora-<name>`), in this order. B1–B4 come first; B5–B10
then go in any order; B11 is last.

### B0. Baseline and references

- B0.1 Run `npm run shots` on `main` and keep the set as the "before".
- B0.2 Add a "UI refresh 2" section to `docs/ROADMAP.md` with B0–B11 (done in the PR that adds
  this plan).

Acceptance:
- [ ] The before set covers every route for owner, counter and accountant, light and dark.

### B1. Tokens and design doc

- B1.1 Add and change the tokens in section 5 in `frontend/src/styles/tokens.css`; keep names
  whose meaning is the same.
- B1.2 Add every new text and graphic pair to `tokens.test.ts` (pills, accent tile, total band,
  canvas, white on the accent gradient's lightest stop).
- B1.3 Rewrite the "Look", "Tokens" and contrast sections of `docs/DESIGN.md`, including D5 and
  D6.

Acceptance:
- [ ] No hex outside `tokens.css` (and the three listed exceptions); `tokens.test.ts` green.
- [ ] Every screen still renders in both themes (compare with B0).

### B2. Brand and art

- B2.1 The assets in section 6; `BrandLockup` component (sizes for sidebar, sign-in, admin).
- B2.2 `HeaderArt` component used by `PageHeader`, hidden below 900 px.
- B2.3 Favicon, PWA icons, `theme-color`, and the product name in the app manifest
  (`services/app_manifest.py`) and `public/admin.webmanifest`.
- B2.4 The product name in one constant (`src/brand.ts`) used everywhere it appears.

Acceptance:
- [ ] Art is decorative to screen readers and absent from printouts.
- [ ] All assets load with the network off (built into the bundle).
- [ ] Dark variants exist and pass a visual check in the shots.

### B3. Shell

- B3.1 Sidebar per section 2 and 7: lockup, Title Case labels, orange active pill, Alerts badge,
  Settings below a divider, foot art and tagline.
- B3.2 Floating top bar: search pill, location pill (D11), bell, user pill and menu; the company
  name in the menu (D2).
- B3.3 Admin shell with the same lockup.

Acceptance:
- [ ] Every module from `modulesFor(role)` appears for each role, no more.
- [ ] Alt+1–9, Alt+0, Ctrl+K and `/` work; focus ring visible on navy, orange and white.
- [ ] Works at 1600, 1440, 1024 and 390 px in both themes.

### B4. Components

- B4.1 `Card` with an optional titled header (icon, title, actions slot).
- B4.2 `KpiCard`: icon tile on the left, label under the figure.
- B4.3 `StatusPill`: tinted in both themes, leading icon per tone, new `info` tone.
- B4.4 `DataTable`: icon or initials tile in the first cell, actions column with roving focus
  (D12), footer slot; `Pager` (D13).
- B4.5 `Button` primary with the accent gradient; `SplitButton` (a menu button with arrows, Enter
  and Esc); icon buttons with required accessible names.
- B4.6 `Breadcrumb`. `DateRange` in `TableToolbar` restyled as one control.

Acceptance:
- [ ] Each component has tests for its states, keyboard use and accessible names.
- [ ] An icon button without a label does not type-check.
- [ ] Existing component tests pass unchanged or are changed with a reason in the PR.

### B5. Sign-in

As section 7, with D1, D2, D9.

Acceptance:
- [ ] Login tests pass; Enter alone signs in; suspended company still disables the form.
- [ ] 390 px layout has no horizontal scroll.

### B6. Dashboard

As section 7.

Acceptance:
- [ ] A counter user never requests `/reports/receivables` or a profit figure (existing test).
- [ ] Each card and row opens its screen by mouse and keyboard.

### B6a. Projects module (new milestone, needs SPEC rules)

- B6a.1 Settle the rules listed in D1 with the owner; write them into `docs/SPEC.md` (new
  business rules and data model) and `docs/GAP_ANALYSIS.md` for anything left open.
- B6a.2 Domain functions first, with unit tests: progress, At Risk, and the status order.
- B6a.3 Table (migration with `tenant_id` and row-level security, copy 0024), model, service,
  API (counts and amounts only for owner and accountant), audit, `docs/API.md`.
- B6a.4 The Projects screen: list in the dashboard's table style, search, status filter, detail
  and editor; link a bill to a project from bill entry if the rules say so.
- B6a.5 Dashboard cards (Active, Completed, Needs Attention, On Hold) read from the API; the
  Duolink admin sees project counts only (ADR 0012).

Acceptance:
- [ ] Contract value and progress never reach counter users (test as a counter user).
- [ ] Every table has `tenant_id` and the `tenant_isolation` policy; tests run as `erp_app`.
- [ ] Status function has unit tests for each status and every boundary.

### B7. Sales bills list (needs a backend change)

- B7.1 Domain function `payment_status(grand_total, allocated, credited)` with unit tests first;
  `amount_due` and `payment_status` on `InvoiceSummary`; filter by them in `GET /invoices`;
  integration test as a counter user; regenerate `src/api/schema.d.ts`; update `docs/API.md`.
- B7.2 The screen per section 7, with the pager.

Acceptance:
- [ ] Paid, Partial, Unpaid, Cancelled and E-way pending each have a test row.
- [ ] Money is `Decimal` end to end; the UI does no money maths.
- [ ] Filters and page survive Back and reload.

### B8. New sales bill

As section 7, with D4 and D8.

Acceptance:
- [ ] `BillKeys.test.tsx` passes at 26 keys or fewer.
- [ ] A bill with lines at two GST rates shows one tax line per rate, matching the API.
- [ ] All sales tests pass; server field errors still land under their field.

### B9. Sales bill view

As section 7, with D3 and D10.

Acceptance:
- [ ] The seller block is the company from Shop settings; no Duolink name on the invoice.
- [ ] Print and Download PDF return the same PDF as `main` for the same bill.
- [ ] Counter users see only the actions they have today.

### B10. Every other screen

As section 7. One PR per group if it gets large (purchases and stock; parties and items;
payments and cash; rates and transport; reports and metrics; settings and admin).

Acceptance:
- [ ] No counter-visible screen shows cost, margin or profit (existing role tests pass).
- [ ] Every list has the pager where its API pages.

### B11. Polish and QA

- B11.1 Shots of every screen, compared with B0 and with the four references at 1600 px.
- B11.2 `npm run qa` (axe, motion, keys) green.
- B11.3 Print a bill, a quotation and a proforma; compare with `main`.

Acceptance:
- [ ] No serious or critical axe violation.
- [ ] Printed documents unchanged.
- [ ] `docs/DESIGN.md` describes the shipped look; `docs/ROADMAP.md` marks the refresh done.

## 9. Prompt (paste into Claude Code, one task per session)

```text
We are restyling the ERP to the "Buildora" look. Read docs/UI_BUILDORA_PLAN.md (the plan, and
the reference images in docs/design/buildora/), docs/DESIGN.md and CLAUDE.md. Use the
frontend-design and ui-ux-pro-max skills.

Do task <B-number> only, on its own branch (style/buildora-<short-name>). Follow its subtasks and
the screen spec in section 7, apply the decisions in section 4, and meet every acceptance
criterion; list each criterion in your final report as met or not met, with evidence (test name,
screenshot path or command output).

Constraints:
- CSS Modules and tokens only; no raw hex outside frontend/src/styles/tokens.css.
- Do not change role checks or the printed bill. Change API responses only where the task says so.
- Keep every keyboard shortcut and focus behaviour that exists today.
- Light and dark themes; 1600, 1440, 1024 and 390 px.
- Update docs/DESIGN.md for anything you change, in the same commit.
- make test and make lint green before you finish. Do not push; tell me when it is ready.

If the plan is unclear, conflicts with the code, or needs an answer from section 10, stop and ask.
```

## 10. Open questions for the owner

Answered by the owner on 6 Nov 2026.

1. **Projects (D1):** build the full projects module. Rules still to settle in B6a.
2. **Brand (D2):** as recommended (Buildora lockup in the sidebar, company name in the header
   eyebrow and user menu). Still open: is "Buildora" a registered mark? Until confirmed, no "®"
   in the app (the mock-ups show one).
3. **Orange (D5):** exactly the picture's orange. Contrast exception documented in D5.
4. **Save as Draft (D8):** agreed, no draft bills; "Save as quotation" in the save menu.
5. **Sign-in (D9):** agreed, no Remember me; "Forgot password?" tells staff to ask the owner.
6. **Share (D10):** agreed, device share sheet with the PDF.
7. **Art (D14):** Duolink is the firm, so Duolink draws and owns the final illustrations; the
   crops of the mock-ups stand in until then.
