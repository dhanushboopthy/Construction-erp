# Design system

The UI is a work tool for a steel and cement counter: staff bill fast under pressure on a PC,
the owner checks numbers. Speed, legibility of figures and keyboard use come first.

Use the project skills for new screens: `frontend-design` (direction, restraint) and
`ui-ux-pro-max` (rules and checks, see `.claude/skills/README.md`). This file wins over generic
search results.

## Look

"Buildora" (mock-ups in `docs/design/buildora/`; decisions D1–D16 in
[UI_BUILDORA_PLAN](UI_BUILDORA_PLAN.md)): a warm-cream canvas (`#FFF8F2`), white cards with
radius 16 and one soft shadow, a navy sidebar in both themes, and orange. There are two oranges
and they are not interchangeable:

- **Brand orange** (`--color-brand-orange` `#F97316`, running to `--color-brand-orange-end`
  `#EA580C` in `--gradient-accent`) is for the primary button and the active nav pill, with a bold
  white label of 16 px or more. This is the one documented contrast exception (below).
- **Accent** (`--color-accent` `#C2410C`) is for links, small text, outline icons, focus rings and
  anything else that must meet 4.5:1. Soft tints of it (`--color-accent-tile`, `-soft`) sit behind
  icon tiles, the selected row and the bill total band.

Status uses green, amber, red and a blue `info` tone, always as a tinted pill with an icon and a
word. Gradients appear only in the named `--gradient-*` tokens and only in named places (the
primary button, sign-in background and waves, header art fade, sidebar foot); never behind
figures, table rows or fields, and none in print. `tokens.test.ts` fails on a gradient anywhere
else and on any glow. Small labels are uppercase with wide tracking; figures are large and
extra-bold. Illustrations are decorative (`aria-hidden`), self-hosted, with a dark variant.

**Frame.** Navy sidebar, 240 px wide. Brand block: the shop's logo on a white plate, or, without one, an orange tile with its initials
(`BrandMark`), the business name from `GET /tenant` (the product name "Construction ERP" stands in until it arrives)
and "Construction ERP" under it. Nav: a Lucide icon and label per module the role may open (the
list comes from `modulesFor(role)`, nothing else), the shortcut (`Alt 2`) shown on hover and
focus and in the tooltip; the current screen sits on a lighter navy block with an orange marker on
the sidebar's left edge. After the modules comes **Alerts**, a button (not a screen) with an orange
count badge of out-of-stock items plus e-way bills still to be made; the badge is hidden at zero
and read out as "3 alerts". Settings sits below a divider (owner only), and the tagline closes
the sidebar ("Bill fast. Close on time." until shops can set their own).

Top bar: the search box that is also the command palette (Ctrl+K or `/`; arrows and Enter) on the
left; on the right the location pill with a live dot, the alerts bell with an orange dot when
there is something to look at, quick actions, a divider, and the signed-in user (avatar, name,
role) whose chevron menu holds the light/dark switch and Sign out. The bell and the sidebar's
Alerts item open the same panel; the count loads with the screen and is fetched again each time
the panel opens.

**Narrow screens.** Below 1200 px the sidebar shrinks to 72 px of icons: the label becomes the
tooltip (and stays for screen readers) and the badge moves onto the icon. Below 900 px it becomes
a scrolling strip of pills at the top, the current one in bright orange; the top bar keeps the
avatar and chevron (name and role are hidden). On screens shorter than 820 px the nav rows are
tighter so Settings stays in view.

**Today.** `PageHeader` (the shop name as eyebrow, the date and "Sales, dues and stock at a
glance." as subtitle), then a row of `KpiCard`s (four across at 1280 px and up, two across below
that, one on a phone), each one link to its detail screen: Net sales today, Profit today (owner),
Customers owe (with the share that is overdue as a bar), We owe suppliers, Cash tied up (owner),
Items in stock (with the share that is out of stock as a bar). The accountant gets an Overdue card
instead of profit. Counter staff get Net sales today, Items in stock and Waiting e-way bills, and
nothing else: their screen never requests the receivables report or a profit figure.

Below the cards (owner and accountant) the **Customer dues** table: top 8 customers who owe money,
most overdue first, then most owed. Columns: customer (avatar, name, oldest bill due), owes,
overdue with "N days late", credit used (bar and %, "Cash customer" when there is no limit), last
payment, status pill, chevron. Search and the status filter live in the URL (`?q=&status=`); a row
opens that customer (`/parties?party=ID`). Status comes from one tested function,
`dueStatus` in `src/lib/dues.ts`, in this order: **Over limit** (credit used above 100%), **Overdue**
(a bill is at least one day past its due date), **Near limit** (80% or more of the limit; the 80%
is a proposal to confirm with the owner, constant `NEAR_LIMIT_PCT`), then **OK**, or **Cash**
(neutral) when the customer has no credit limit. Under the table: the stock-levels card with
orange bars and a reorder tip, and the monthly sales chart (owner and accountant) whose bars grow
in once on load, the current month in orange and the other months in slate, values on hover or
focus.

**Light and dark.** A sun/moon button switches and remembers the choice per computer; until
someone picks, the app follows the operating system (`public/theme-init.js` applies it before
paint). Both themes are designed: dark is not the light theme inverted. In dark the accent and the
brand orange turn light orange (`#FB923C`) and the text on them navy (so the exception below does
not apply in dark), cards sit on `--color-surface` over the navy canvas, and the tints
(`--color-accent-tile`, `--color-total-band`, pills) become translucent orange or status colours.

**Focus.** Every focusable element gets a solid 3 px orange ring (`--color-focus`, at least 3:1
on white, the canvas and dark surfaces). Inside the sidebar the ring switches to the bright orange
so it shows on navy.

## Tokens (`frontend/src/styles/tokens.css`)

| Token                                                        | Light / dark                                                             | Use                                                                                                                                   |
| ------------------------------------------------------------ | ------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------- |
| `--color-bg`                                                 | `#FFF8F2` / `#0B1220`                                                    | Page canvas (warm cream in light)                                                                                                     |
| `--color-bg-warm`, `--color-band`                            | `#FDEEE2`, `#F8F1EA` / `#141C2B`, `#1A2639`                              | Header art fade; table header and summary bands                                                                                       |
| `--color-surface`                                            | `#FFFFFF` / `#131D2E`                                                    | Cards, tables, forms                                                                                                                  |
| `--color-surface-raised`                                     | `#FFFFFF` / `#1A2639`                                                    | Menus, dialogs                                                                                                                        |
| `--color-fill`, `--color-fill-hover`                         | `#F8F1EA`, `#EFE5DA` / `#1D2A3F`, `#26354D`                              | Tracks, segmented controls, grey buttons                                                                                              |
| `--color-hover`                                              | navy 4% / white 5%                                                       | Row and menu hover on content                                                                                                         |
| `--color-label`                                              | `#0F1E33` / `#E8EDF5`                                                    | Text (navy)                                                                                                                           |
| `--color-secondary`                                          | `#5B6678` / `#9AA6B8`                                                    | Labels, secondary text                                                                                                                |
| `--color-separator`                                          | `#F0E6DC` / `#243247`                                                    | Hairlines                                                                                                                             |
| `--color-control-border`                                     | `#76839A` / `#6B7A91`                                                    | Input borders, quiet chart bars (3:1 non-text floor)                                                                                  |
| `--color-sidebar`, `-active`                                 | `#0F1E33`, `#1E3354` / `#08111F`, `#18294A`                              | Sidebar and its active block (navy in both themes)                                                                                    |
| `--color-on-sidebar`, `-muted`                               | `#FFFFFF`, `#A9B4C6` / `#FFFFFF`, `#94A3B8`                              | Sidebar text and icons; tagline, section labels                                                                                       |
| `--color-sidebar-hover`, `-line`                             | white 7% / 12%                                                           | Sidebar hover and dividers                                                                                                            |
| `--color-accent`                                             | `#C2410C` / `#FB923C`                                                    | Primary buttons, links, active marks                                                                                                  |
| `--color-accent-strong`                                      | `#9A3412` / `#FDBA74`                                                    | Hover on accent                                                                                                                       |
| `--color-on-accent`                                          | `#FFFFFF` / `#0B1220`                                                    | Text on accent: white on light, navy on dark                                                                                          |
| `--color-accent-bright`                                      | `#F97316` / `#FB923C`                                                    | Decorative: brand tile, alert dot, count badge, sidebar marker; text on it is navy (`--color-on-accent-bright`)                       |
| `--color-brand-orange`, `-end`                               | `#F97316`, `#EA580C` / `#FB923C`, `#F97316`                              | Primary button (`--gradient-accent`) and active nav pill only; label is `--color-on-brand-orange` (white / navy), bold, 16 px or more |
| `--color-accent-tile`, `--color-total-band`                  | `#FFEDD5` / orange 16%                                                   | Icon tiles (orange outline icon on it) and the bill total band (label text on it)                                                     |
| `--color-hero`                                               | `#0F1E33` / `#1E3354`                                                    | The navy summary card (white text)                                                                                                    |
| `--color-good` / `-warn` / `-critical`                       | `#15803D` `#B45309` `#B91C1C` / `#4ADE80` `#FBBF24` `#F87171`            | Status, always with a word; `-soft` tints badges and alerts                                                                           |
| `--color-neutral-pill`                                       | `#64748B` / `#94A3B8`                                                    | "Cash customer", "Draft", "No data"                                                                                                   |
| `--pill-{good,warn,critical,neutral,accent,info}-bg` / `-fg` | light tint + status colour / translucent tint + lighter status colour    | Status pills, tinted in both themes. `info` (blue) is rare: "Completed"-type states                                                   |
| `--color-series-1..4`                                        | orange, navy, slate, light slate / orange, steel blue, slate, dark slate | Chart series (sales by segment); replaces the old `--color-chart-*`                                                                   |
| `--sidebar-width`, `--topbar-height`                         | 256 px (72 px below 1200 px), 76 px                                      | Sidebar column, top bar                                                                                                               |
| `--radius-card`, `--radius-control`                          | 16 px, 10 px                                                             | Cards; inputs and buttons                                                                                                             |
| `--shadow-card`, `--shadow-raised`                           | soft navy shadow / ring + black                                          | Cards; menus and dialogs. No glow                                                                                                     |

**Contrast (light / dark).** Measured from the token values (WCAG 2.x); the test
`src/styles/tokens.test.ts` fails if any pair drops below its floor, so this table cannot drift.

| Pair                                                       | Light                        | Dark                         | Floor     |
| ---------------------------------------------------------- | ---------------------------- | ---------------------------- | --------- |
| label on canvas                                            | 15.9                         | 15.9                         | 4.5       |
| label on card                                              | 16.7                         | 14.4                         | 4.5       |
| label on the bill total band (`--color-total-band`)        | 14.6                         | 10.9                         | 4.5       |
| secondary on canvas                                        | 5.5                          | 7.6                          | 4.5       |
| secondary on card                                          | 5.8                          | 6.9                          | 4.5       |
| secondary on fill / on band                                | 5.2 / 5.2                    | 5.9 / 6.2                    | 4.5       |
| accent (link, text) on card                                | 5.2                          | 7.5                          | 4.5       |
| accent on canvas                                           | 4.9                          | 8.3                          | 4.5       |
| accent on its icon tile (`--color-accent-tile`)            | 4.5                          | 5.7                          | 4.5       |
| accent on its soft tint                                    | 4.6                          | 5.7                          | 4.5       |
| `on-accent` on accent / accent-strong (flat button, hover) | 5.2 / 7.3                    | 8.3 / 11.1                   | 4.5       |
| navy on decorative orange (brand tile, badge)              | 6.0                          | 7.4                          | 4.5       |
| good, warn, critical on card                               | 5.0, 5.0, 6.5                | 9.7, 10.1, 6.1               | 4.5       |
| pill text: good, warn, critical, neutral, accent, info     | 4.6, 4.5, 5.3, 6.9, 4.5, 5.5 | 7.2, 7.5, 5.0, 5.0, 5.7, 6.6 | 4.5       |
| white on sidebar                                           | 16.7                         | 18.9                         | 4.5       |
| muted sidebar text on sidebar                              | 8.0                          | 7.4                          | 4.5       |
| on-hero / muted on the navy summary card                   | 16.7 / 8.0                   | 12.7 / 6.9                   | 4.5       |
| **Exception:** white on brand orange `#F97316`             | **2.8** (test floor 2.7)     | navy on `#FB923C`: 8.3       | see below |
| **Exception:** white on brand orange end `#EA580C`         | **3.6** (test floor 3.5)     | navy on `#F97316`: 6.7       | see below |
| control border on card / canvas / band                     | 3.8 / 3.6 / 3.4              | 3.9 / 4.3 / not tested       | 3         |
| control border on fill                                     | 3.4                          | 3.3                          | 3         |
| focus ring on card / canvas                                | 5.2 / 4.9                    | 7.5 / 8.3                    | 3         |
| bright orange on sidebar (marker, focus)                   | 6.0                          | 8.4                          | 3         |
| status colours, accent and series 1–3 as graphics on card  | 4.8 or more                  | 3 or more                    | 3         |

**The orange contrast exception (D5).** The owner chose the mock-up's orange exactly. White on
`#F97316` is 2.8:1 and on `#EA580C` 3.6:1, below the 4.5:1 floor of principle 6. The exception is
limited to these two pairs (`--color-on-brand-orange` on `--color-brand-orange` and
`--color-brand-orange-end`), to bold labels of 16 px or more, in light mode only. In
`tokens.test.ts` they are in `BRAND_ORANGE_PAIRS`, held at the measured ratio (2.7 and 3.5 in light)
so they cannot get worse, while dark mode must meet the full 4.5. In `npm run qa`, axe's
colour-contrast rule is off only for elements carrying `data-brand-orange`, and nowhere else.
Links, small text, pills and focus rings never use brand orange; they use `--color-accent`.

**Fallback: navy text on the orange.** If counter staff find the white labels hard to read, set
`--color-on-brand-orange` to `--color-label` navy (`#0F1E33`) in light. That is one token, and the
pair becomes 6.0:1 on `#F97316` and 4.7:1 on `#EA580C`, which meets the floor; then delete the
exception from `BRAND_ORANGE_PAIRS` and the `data-brand-orange` marker.

**Type:** Plus Jakarta Sans (variable), self-hosted so counter PCs work offline; one family for
everything. Titles 800 weight with tight tracking; small labels 700, uppercase, +0.08em. Numbers
use tabular figures (`.num`).

**Shape:** radius 10 (controls), 12 (menus, dialogs), 16 (cards, `--radius-card`), 999 (pills).
`--radius-lg` equals `--radius-md` so existing rules keep working. Spacing on a 4-px scale. Icons are Lucide
(`lucide-react`), 18–20 px, stroke ~1.9. Motion 150–250 ms, ease-out; the only entrance animation
is the chart bars and stock bars growing in; reduced motion turns every animation and transition
off (`animation: none`, not a zero-length one, so a delayed bar is never held hidden).

**Colour outside `tokens.css`.** Components use tokens only. The three places a CSS variable cannot
reach hold a colour by hand: `index.html` (`theme-color`, the browser bar), `public/favicon.svg`
(navy and orange), and the select chevron in `Field.module.css` (a data URI, slate `#76839A`, the
control-border grey). Change them together with the tokens.

**Sizes.** `--row-height` (64 px table rows), `--icon-tile` (40 px KPI icon tile), `--avatar-sm` and
`--avatar-md` (32 and 40 px), `--bar-height` (8 px progress bars).

## Principles

1. **Keyboard first.** Every flow works without a mouse: Alt+1–9 and Alt+0 modules, Enter to add a line,
   F-keys documented on screen. Visible focus rings always. These are defaults: each user can
   change their own at Ctrl+Shift+Alt+1 (SPEC §9), so a screen reads its key from
   `useComboFor(...)` / `useShortcut("new", ...)`, never from a hard-coded `Alt+N`.
2. **Figures are the hero.** Totals large and tabular; the bill total sits on the navy card.
3. **Colour means something.** Orange marks what to do or where you are; status colours always
   come with a word. Cards carry content, never other cards.
4. **Say what happens.** Buttons name the action ("Save bill", "Approve with PIN"); errors say
   what is wrong and what to do; empty screens say how to start.
5. **Owner-only data looks the same** but never reaches staff screens (enforced by the API).
6. **Accessibility floor:** contrast 4.5:1, labels on every input, status not by colour alone,
   reduced motion respected, works at 1024 px and on a phone for the owner.
7. **Tamil labels later:** keep strings in one place per screen so translation can be added.

## Components (`frontend/src/components/`)

Build screens from these; each has tests for its states, keyboard use and accessible names.

| Component                                   | What it is                                                                                                                              | Rules                                                                                                                                                                                                                      |
| ------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `PageHeader`                                | Eyebrow (shop or section), title (`<h1>`), subtitle, actions slot on the right                                                          | One per screen. The title is the only `<h1>`                                                                                                                                                                               |
| `KpiCard`                                   | Label, big tabular value, icon tile coloured by tone, optional note, optional progress bar, optional link                               | With `href` the whole card is one link. The bar is `role="progressbar"` with `aria-valuenow/min/max` and the percentage written beside it. The value shrinks with the card so a long amount fits                           |
| `StatusPill`                                | Icon and word on a tone: good, warn, critical, neutral, accent                                                                          | `label` is required (a pill without text does not type-check). Solid in light, tinted in dark                                                                                                                              |
| `Card`                                      | White card, `--radius-card`, one shadow; optional title with an orange outline icon and an actions slot                                 | With a title it is a labelled region (`<h2>`); without one it is a plain box. The icon is decorative                                                                                                                       |
| `Breadcrumb`                                | `<nav aria-label="Breadcrumb">` of links, ending in the current page                                                                    | Last item has `aria-current="page"` and is not a link                                                                                                                                                                      |
| `SplitButton`                               | Primary action plus an arrow button that opens a menu of related actions                                                                | Arrow is `aria-haspopup="menu"` with `aria-expanded`; Up/Down open and move, Enter picks, Escape closes and returns focus                                                                                                  |
| `BrandMark`                                 | The shop's logo, or its initials on a tile; the page supplies the tile (size, shape)                                                    | Decorative (`aria-hidden`, the name is beside it). The logo sits on `--color-logo-plate` (white) so any logo reads in both themes. If the image fails to load, the initials stand in                                       |
| `Avatar`                                    | Initials in a circle, navy or orange picked from the name, 32 or 40 px                                                                  | Decorative next to a name; give `label` when it stands alone                                                                                                                                                               |
| `ProgressBar`                               | A bar with its percentage beside it, `role="progressbar"`                                                                               | Used by `KpiCard` and the credit-used column                                                                                                                                                                               |
| `DataTable`                                 | The list pattern: 64 px rows, two-line first cell (`PrimaryCell`), right-aligned tabular figures, status column, chevron, sticky header | With `onOpen`: Up/Down between rows, Enter opens, click opens, the selected row has the accent marker. With `rowActions`: Left/Right move between a row's icon buttons. Draws loading, error (with retry) and empty states |
| `TableToolbar` + `useTableFilters`          | Search (waits for a pause in typing; `/` focuses it), status `<select>`, optional date range                                            | Filters live in the URL (`?q=&status=&from=&to=`), so Back, reload and a pasted link keep them                                                                                                                             |
| `Button`                                    | `primary` (orange, one per screen), `secondary` (outlined), `ghost` (text only)                                                         | Radius 8; always `type="button"` unless it submits                                                                                                                                                                         |
| `Field` family                              | Label above, hint and error under, 8 px radius, 3 px focus ring                                                                         | Error and hint are linked with `aria-describedby`; a field error turns the border red                                                                                                                                      |
| `Segmented`                                 | One choice out of a few, always visible                                                                                                 | A radio group: one tab stop, arrows, Home and End                                                                                                                                                                          |
| Tabs (`styles.tabs` in `Ledger.module.css`) | Route tabs as a segmented strip                                                                                                         | Used by the Reports, Stock, Rates, Transport and Settings layouts                                                                                                                                                          |

`Metric` (the KPI-catalogue figure with a formula tooltip) stays on the stock and report screens;
only the dashboard uses `KpiCard`. `Ledger.module.css` keeps the dense editable tables (bill
lines, setup lists) and the report tables; `DataTable` is for read-and-open lists (sales,
purchases, payments, parties, items, stock, transfers, trips, projects) and a list screen moves
to it only when its rows open something.

## Patterns

- **Lists.** Every list screen is a `PageHeader`, a `TableToolbar` and a `DataTable`. Search is
  always there; a status filter is there where the rows have a status (Sales bills: e-way bill
  pending or posted; Stock: in or out of stock; Payments: received or paid out; Trips: paid or
  unpaid; Purchases: stock or customer's site; Items: category; Parties: customers or
  suppliers). The filters live in the URL (`?q=&status=`, and `place` on Stock), so Back, reload
  and a pasted link keep them, and opening a bill or a row keeps them too. `/` jumps to the
  search box. Not lists, so not converted: the cash book and the daily rate board (entry grids for
  one day) and the stock counts picker.
- **Sign-in.** From 900 px a split page: a navy panel on the left with the business's logo or
  initials, its name and tagline (from `GET /tenant`, which is open to signed-out visitors and
  returns nothing but those two things and the logo's address), and the white form card on the right. Below 900 px the panel is a
  slim navy banner above the form. If the name cannot be read the page still works and says
  "Construction ERP". The form works with the keyboard alone (username has focus on arrival, Tab,
  password, Enter) and errors appear under it.
- **Reports and settings.** Both start with a `PageHeader` (the module's purpose as subtitle).
  Reports keep the tab strip of sections the role may open (owner-only reports are not in the
  strip for counter staff, and their routes are guarded as before). Settings put the sections in a
  column on the left from 1100 px (the current one on an accent tint with an orange marker) and
  in a scrolling strip above that. Headline numbers on report screens are `Metric`s: the same card
  look as `KpiCard` (radius 12, small caps label, large tabular value) plus the KPI-catalogue
  formula tooltip, which is why `Metric` was restyled rather than replaced. The "Rule B8" tag on a
  setting is a neutral pill.
- **Charts.** Series are told apart by pattern as well as colour: the sales-by-segment chart uses
  solid, solid, hatched and dotted fills, the legend repeats the pattern, and the same numbers are
  in a table under it. On Today the current month is orange and also bold and underlined in its
  label, with the value on hover or focus.
- **Entry screens (bill, purchase).** A white header card (customer, delivery, shop, date), one
  white card per line with the Field style (label above, error under the field), and the totals on
  the right in a navy card: line figures in white, the grand total large and white (`--color-on-hero`
  on `--color-hero`, 12.7:1 or better), problems in `--color-on-hero-critical`. Below 1100 px the
  totals card moves under the lines. The order of the fields is part of the design: from a line's
  item, two Tabs reach Quantity and Enter adds the next line; `BillKeys.test.tsx` fails if a
  5-line bill ever needs more keys than the 26 it takes today.
- **Forms.** Settings and other full-page forms are sections (heading and purpose on the left),
  two columns of fields from 1100 px and one below, with a sticky save bar. Editors beside a list
  (item, customer) stay one column in their side panel. Errors sit under their field.
- **List + editor.** Setup lists (users, locations, later items and parties) are a ledger table
  with an editor panel beside it (stacked below 1100 px). The row being edited carries the
  accent tint and marker bar. Alt+N opens a new record, Up/Down move between rows, Enter opens, Esc
  closes and returns focus to the row.
- **Settings say which rule they change.** A setting that controls a business rule shows a
  small "Rule B8" tag next to its label, so the owner can find it in docs/SPEC.md.
- **Errors sit under the field** they belong to (`aria-describedby`); server errors with a
  `field` are shown there too, others above the save button.
- **Phone:** below 900 px the sidebar becomes a scrolling strip of pills at the top; Sign out is
  in the user menu at the right of the top bar.
- **Command palette.** Every screen and common action is reachable from the search box; new
  actions go in `frontend/src/actions.ts` with the module they belong to (roles follow it).

## Checking the look

`npm run shots` (in `frontend/`, with the dev stack up and seeded) signs in as the owner, counter
and accountant seed users and saves a PNG of every routed screen in light and dark at 1440, 1024
and 390 px, plus the sign-in page, to `frontend/screenshots/baseline/<role>/<theme>-<width>/`
(git-ignored). Options: `--out <folder>`, `--roles owner,counter`, `--only sales,reports`. It
writes `manifest.json` and exits non-zero if a screen redirects. The screen list is in
`frontend/scripts/shared.ts`; it checks itself against `src/modules.ts`, so a new module
fails the run until it is added. Take a set before a UI change and another after, and compare.
Use development seed data only, never production. The UI refresh in
[UI_REFACTOR_PLAN](UI_REFACTOR_PLAN.md) uses this as its baseline.

`npm run qa` (same setup) is the browser check behind the accessibility floor. `axe` runs axe-core
on every screen as every role that may open it, in both themes at 1440 and 390 px, and fails on
any serious or critical violation (colour contrast included). `motion` loads Today, Sales and
Items with reduced motion on and fails if anything still animates. `keys` tabs through Today,
bill entry, purchase entry and Items, and fails on a tab stop without a visible focus ring; it
also checks Alt+1–4 and opening and closing the Items editor from the keyboard. Choose with
`--only axe,motion,keys` and `--roles owner`.

**Scrolling tables.** A table that scrolls sideways on a phone sits in a box that is a labelled
region and a tab stop (`scrollRegion(label)` in `components/scrollRegion.ts`), so a keyboard user
can reach the hidden columns. `DataTable` adds it only when rows are not openable, because the
row buttons already give the keyboard a way in and the first Tab must land on the first row.

**Tinted nav items** (the current Settings section) use `--color-accent-strong` for text: the
plain accent is 4.3:1 on its own tint over the page background. `tokens.test.ts` checks pairs
over the page background as well as over a card.

**Shop logo.** The owner uploads it in Settings › Shop details (`LogoSection`): a square PNG
(32 to 2048 px) or a plain SVG, up to 200 KB, replaced or removed at once, not part of "Save shop
details". The API checks the type from the bytes, rejects an SVG with anything beyond drawing
shapes (no script, style sheet, image, foreignObject or outside link), and serves it with
`nosniff` and a policy that forbids scripts and sub-resources. It is shown only through `<img>`.
