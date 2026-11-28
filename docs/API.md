# API conventions

Base path `/api/v1`. Interactive docs at `/api/docs` in development (off in production).

## Requests and responses

- JSON in and out. Money and quantities are **decimal strings** (`"1180.50"`), never floats.
- Dates `YYYY-MM-DD`; timestamps ISO 8601 in UTC. The UI shows Asia/Kolkata.
- Lists: `?limit=50&offset=0` (max 200) → `{items, total, limit, offset}`.
- Writes that touch several tables run in one transaction.
- Invoice and payment creation take an `Idempotency-Key` header (Milestone 6, G19).

## Errors

Every error has the same body:

```json
{ "code": "CREDIT_LIMIT_EXCEEDED", "message": "…", "field": null, "request_id": "9f2c…",
  "requires_owner_approval": true }
```

| Status | Code examples | Meaning |
| --- | --- | --- |
| 401 | `NOT_AUTHENTICATED` | Missing, expired or invalid token. The client refreshes once. |
| 403 | `PERMISSION_DENIED` | Role not allowed. |
| 404 | `NOT_FOUND` | |
| 409 | `USERNAME_TAKEN`, `LAST_OWNER`, `CREDIT_LIMIT_EXCEEDED`, `BELOW_COST`, `RETURN_WINDOW_CLOSED` | Business rule. With `requires_owner_approval: true` the UI offers the owner PIN prompt. |
| 422 | `VALIDATION_ERROR` | `field` names the first bad field; `errors` lists all. |
| 423 | `ACCOUNT_LOCKED` | Too many wrong passwords. |

## Auth flow

0. The address picks the company (ADR 0011): `acme.<BASE_DOMAIN>` is the company `acme`.
   `GET /tenant` → `{slug, name, status}` for the sign-in page. An unknown address answers 404
   `TENANT_NOT_FOUND`. A suspended or closed company answers 403 `TENANT_SUSPENDED` /
   `TENANT_CANCELLED` on every route.
1. `POST /auth/login {username, password}` → `{access_token, expires_in, user}` + refresh cookie.
   The username is looked up in the address's company only.
2. Send `Authorization: Bearer <access_token>`.
3. On 401, `POST /auth/refresh` (cookie only) → new token + new cookie; retry once.
4. `POST /auth/logout` revokes the session and clears the cookie.

## Role-shaped responses

Endpoints that return cost, margin or profit use separate response models for owners and
staff (for example `ItemOwnerOut` and `ItemOut`). Choose the model with `principal.sees_cost`;
never rely on the UI to hide fields. Test each such endpoint as a counter user.

## Endpoints (Milestone 16: Duolink admin, ADR 0012)

Only at `admin.<BASE_DOMAIN>` (404 elsewhere), under `/admin`, with a Duolink admin's token (type
`platform`; a company user's token answers 401). Answers carry counts and statuses, never amounts.

| Method | Path | What |
| --- | --- | --- |
| POST | `/admin/auth/login {email, password}`, `/admin/auth/refresh`, `/admin/auth/logout` | Admin sign-in; cookie `duolink_admin_refresh` on `/api/v1/admin/auth` |
| GET | `/admin/auth/me` · POST `/admin/auth/change-password` | The signed-in admin |
| GET | `/admin/overview` | Companies by status, new this month, active users, open sessions, sign-ins and wrong passwords (24 h, 7 d), trials ending in 7 days |
| GET | `/admin/tenants?q&status&plan` | Companies with users and shops against their limits, bills in 30 days, last sign-in |
| POST | `/admin/tenants {name, slug, plan, state_code, owner_username, owner_full_name, owner_password}` | New company with starter data and its first owner. 409 `SLUG_TAKEN` / `SLUG_INVALID` |
| GET / PATCH | `/admin/tenants/{id}` `{name?, plan?, max_users?, max_locations?, trial_ends_at?}` | Detail; null limits return to the plan's |
| POST | `/admin/tenants/{id}/suspend {reason}`, `/admin/tenants/{id}/reactivate` | Suspend ends every session and blocks sign-in |
| GET | `/admin/users?tenant_id&q&role&active&locked&never_signed_in&include_removed` | Users of every company (filters changed in M19) |
| POST | `/admin/users/{id}/deactivate`, `/activate`, `/unlock`, `/sign-out` | Support actions (409 `LAST_OWNER`, `PLAN_USER_LIMIT`) |
| POST | `/admin/users/{id}/reset-password` | `{temporary_password}`, shown once |
| GET | `/admin/activity?tenant_id&action` · `/admin/audit?tenant_id&action` | Sign-ins at companies · what admins did |

## Endpoints (Milestone 17: Duolink staff and roles, ADR 0013)

Same address and token as Milestone 16. **Support** can read (`GET`) everything in `/admin`; every
other method below needs a **Super Admin** and answers 403 `PERMISSION_DENIED` to Support. That
includes the Milestone 16 writes (company create, update, suspend, reactivate; user deactivate,
activate, unlock, reset password, sign out). The sign-in routes need no role.

| Method | Path | Role | What |
| --- | --- | --- | --- |
| GET | `/admin/staff` | any admin | Staff with role, active, locked, must-change-password, open sessions |
| POST | `/admin/staff {full_name, email, mobile?, password, role = support}` | Super Admin | New member with a temporary password. 409 `EMAIL_TAKEN`; 422 on a bad email, mobile or short password |
| PATCH | `/admin/staff/{id} {full_name?, mobile?, role?, is_active?, reason?}` | Super Admin | Send only what changes; `mobile: null` clears it. 409 `LAST_SUPER_ADMIN`, `SELF_CHANGE`; 404 |
| POST | `/admin/staff/{id}/reset-password` | Super Admin | `{temporary_password}`, shown once; their sessions end and they must change it |
| POST | `/admin/staff/{id}/unlock`, `/admin/staff/{id}/sign-out` | Super Admin | Clear a lockout · end every session |
| GET | `/admin/auth/me` | any admin, even before the change | Now also `mobile`, `role`, `must_change_password` |
| POST | `/admin/auth/change-password {current_password, new_password}` | any admin, even before the change | 204; signs the admin out everywhere. 401 wrong current password; 409 `PASSWORD_UNCHANGED` |
| GET | `/admin/audit` | any admin | Rows now also carry `target_admin_email` |

Until a member has changed a temporary password, every other admin call answers 403
`PASSWORD_CHANGE_REQUIRED` (only `/auth/me`, `/auth/change-password` and `/auth/logout` work).

## Endpoints (Milestone 20: plans and pricing catalogue)

Same address and token as Milestone 16. Reads are open to any admin; writes need a **Super Admin**
(403 `PERMISSION_DENIED` otherwise). These are the only admin paths that carry a price.
Prices are Decimal strings (`"999.90"`); a JSON number with a fraction answers 422. Every write is
in the platform audit log.

| Method | Path | Role | What |
| --- | --- | --- | --- |
| GET | `/admin/billing/plans?include_archived` | any admin | Plans in order, with `prices[]`, `features[]` and `companies` (how many are on it). `include_archived=false` is what the onboarding picker uses |
| GET | `/admin/billing/plans/features` | any admin | The feature catalogue `[{code, name, description}]` |
| GET | `/admin/billing/plans/{id}` | any admin | One plan. 404 `PLAN_NOT_FOUND` |
| POST | `/admin/billing/plans {code, name, short_description?, long_description?, max_users, max_locations, features?, is_popular?, sort_order?, prices[], reason?}` | Super Admin | 201. `prices[]` is `{duration_value, duration_unit: day\|month\|year, price, is_active?}`. 409 `PLAN_CODE_TAKEN`, `PLAN_CODE_INVALID`, `PLAN_PRICE_COUNT` (1 to 6), `PLAN_PRICE_DUPLICATE`, `PLAN_PRICE_DURATION`, `PLAN_PRICE_AMOUNT`, `PLAN_FEATURE_UNKNOWN`, `PLAN_LIMIT_INVALID` |
| PATCH | `/admin/billing/plans/{id}` `{name?, short_description?, long_description?, max_users?, max_locations?, features?, prices?, is_active?, is_popular?, sort_order?, reason?}` | Super Admin | Send only what changes; `prices` replaces the whole list; `is_active: true` restores an archived plan. Setting `is_popular` clears it elsewhere. 409 as above, and `PLAN_INACTIVE` for popular on an archived plan. The code never changes |
| POST | `/admin/billing/plans/{id}/duplicate` | Super Admin | 201. Next free code (`PRO_COPY`, `PRO_COPY_2`), same limits, features and prices, never popular |
| POST | `/admin/billing/plans/{id}/archive {reason}` | Super Admin | Hidden from pickers; clears `is_popular`. Companies on it keep it |
| POST | `/admin/billing/plans/{id}/delete {confirmation: "DELETE", reason}` | Super Admin | 204. 409 `CONFIRMATION_MISMATCH` (case-sensitive), `PLAN_IN_USE` while any company is on it |

### Endpoints (Milestone 21: subscriptions, payments, revenue)

Under `/admin/billing`. Reads: any admin. Writes: Super Admin (403 `PERMISSION_DENIED` otherwise).
Money is a Decimal string (`"999.90"`), dates are ISO strings. These are the only admin paths that
carry revenue. Every write is in the platform audit log.

| Method | Path | Role | What |
| --- | --- | --- | --- |
| GET | `/admin/billing/subscriptions?status&plan&expiring_within&tenant_id&search&limit&offset` | any admin | `{items, total}`. A row: `id`, `tenant_id`, `tenant_slug`, `tenant_name`, `plan_id`, `plan_code`, `plan_name`, `status` (`trial\|active\|expired\|cancelled`, worked out from the dates), `starts_at`, `expires_at`, `days_left` (negative once ended), `needs_review`, `duration_value`, `duration_unit`, `price`, `cancelled_at`, `cancel_reason` |
| POST | `/admin/billing/subscriptions/{id}/renew {plan_id, price_id?, custom_days?, amount, method: cash\|bank\|upi\|cheque\|razorpay, reference?, notes?, paid_at?}` | Super Admin | Send exactly one of `price_id` and `custom_days`. Answers the updated row. 409 `RENEWAL_CHOICE`, `RENEWAL_DURATION`, `PAYMENT_AMOUNT`, `PAYMENT_METHOD`, `PLAN_INACTIVE`, `PRICE_NOT_FOUND` |
| POST | `/admin/billing/subscriptions/{id}/cancel {reason}` | Super Admin | The company becomes read-only. 409 `ALREADY_CANCELLED` |
| GET | `/admin/billing/payments?from&to&method&tenant_id&limit&offset` | any admin | `{items, total, totals: {received, reversed, net}}`. A payment: `id`, `subscription_id`, `tenant_id`, `tenant_name`, `plan_code`, `plan_name`, `amount` (negative on a reversal), `method`, `reference`, `notes`, `paid_at`, `period_starts_at`, `period_ends_at`, `reverses_id`, `reversed`, `recorded_by` |
| POST | `/admin/billing/payments/{id}/reverse {reason}` | Super Admin | Adds a negative row that points at the payment; answers that row. The expiry does not change. 409 `PAYMENT_REVERSED`, `PAYMENT_IS_REVERSAL` |
| GET | `/admin/billing/dashboard` | any admin | `companies_by_status` (`trial`, `active`, `suspended`, `cancelled`), `active_subscriptions`, `revenue_month`, `revenue_fy`, `new_companies_month`, `renewals_month`, `expiring_30`, `trend[12]` (`month`, `revenue`, `signups`, oldest first), `plan_breakdown[]`, `expiring_soon[]` |

Company side. `GET /tenant` (no sign-in) also answers `access_state` (`full` or `read_only`),
`subscription_status`, `expires_at` and `days_left`; no amount. A `read_only` company answers
**403 `SUBSCRIPTION_EXPIRED`** to every non-GET request. Still allowed: sign-in, refresh, logout,
and change-password (every PDF and export is a GET). A suspended or closed company is still
blocked outright, as before.

Changed elsewhere: `plan` on `/admin/tenants` rows, the create and update bodies and the `plan`
filter is now a plan code (`TRIAL`, `BASIC`, `PRO`, or any code Duolink added; sent in any case,
answered in capitals), with `plan_id` and `plan_name` on rows. Giving a company an unknown plan
answers 404 `PLAN_NOT_FOUND`; an archived one, 409 `PLAN_INACTIVE` (a company may stay on its own
archived plan). `GET /tenant/plan` (owner) answers `plan` as the code and `plan_name`.

## Endpoints (Milestone 24: system health, notifications, maintenance, audit)

No answer carries an amount, a secret, a key or a connection string. All under `/api/v1/admin`
unless stated; "any admin" includes Support.

| Method | Path | Role | What |
| --- | --- | --- | --- |
| GET | `/admin/system/health` | any admin | `as_of`; `api` (`started_at`, `uptime_seconds`, `version`, `changelog_version`, `python_version`, `environment`); `database` (`up`, `round_trip_ms`, `size_bytes`, `connections_in_use`, `server_version`, `migrations` check); `disks[]` (`name` backups or files, `watched`, `total_bytes`, `free_bytes`, `free_percent`, `low`); `backup` (`check`, `last_success_at`, `age_hours`, `stale`, `offsite_synced_at`); `gsp` check; `counters` (`companies`, `active_users`, `open_sessions`, `audit_events_today`, `admin_actions_today`, `open_tickets`); `maintenance` |
| GET | `/admin/notifications` | any admin | `{count, items[]}`; an item is `id`, `level` (`critical`, `warning`, `info`), `title`, `body`, `link`; most serious first. Worked out on each call |
| GET | `/admin/system/maintenance` | any admin | `enabled`, `message`, `cause` (`operator`, `restore`, or null), `operator_enabled`, `operator_message`, `changed_by`, `enabled_at`, `updated_at`, `restoring` |
| POST | `/admin/system/maintenance {enabled, message?}` | Super Admin | Turns the operator switch on or off; 409 `MESSAGE_TOO_LONG` over 300 characters. Audited |
| GET | `/admin/system/settings` | any admin | `security` (environment, domains, cookie and token settings, login limits, providers; no secret) and `lifecycle` (trial days, banner days, bell thresholds) |
| GET | `/admin/audit?tenant_id&admin_id&action&date_from&date_to&limit&offset` | any admin | Admin actions, newest first. Dates are whole days in India, both ends included. 409 `DATE_RANGE` when the end is before the start |
| GET | `/admin/audit/export?` the same filters | Super Admin | The same rows as CSV (`id`, `at`, `admin`, `action`, `company`, `target_user_id`, `target_admin`, `details`, `ip`), up to 50,000. Audited as `audit_export` |
| GET | `/admin/activity?tenant_id&action&date_from&date_to&limit&offset` | any admin | Sign-ins, with the same date filter |
| GET | `/maintenance` | open (company host) | `{enabled, message}`: the notice the company's "Back soon" screen polls. Never closed by maintenance |
| GET | `/health/live` | open | `{status: ok}`; same as `/health`. `/health/ready` also checks the database |

**Maintenance on.** Every company route answers 503 `MAINTENANCE` with `message`,
`maintenance_message` (Duolink's text or null) and `retry_after_seconds`. Still answering: every
`/admin/*` route, `/health`, `/health/live`, `/health/ready`, `GET /tenant`, `GET /tenant/logo` and
`GET /maintenance`. New platform audit actions: `maintenance_on`, `maintenance_off`, `audit_export`.

## Endpoints (Milestone 25: backup and recovery)

Every path is under `/api/v1/admin`. Long work (a dump, a company archive, a restore) answers
**202 with a job**; poll `GET /backups/jobs/{id}` until `status` is `succeeded` or `failed`.
Support may list and read; every other call is a Super Admin's and answers 403 to Support.

| Method | Path | Who | Notes |
| --- | --- | --- | --- |
| GET | `/backups` (`kind`, `company_id`, `limit`) | any admin | Newest first: `kind` (`platform`, `company`), `source` (`scheduled`, `manual`, `safety`, `uploaded`), `company`, `file_name`, `size_bytes`, `sha256`, `schema_revision`, `status` (`running`, `verified`, `failed`), `protected`, `note`, `error`, `file_present`, `restore_command` (platform backups only; shown, never run) |
| GET | `/backups/summary` | any admin | `last_backup_at`, `verified_count`, `failed_count`, `storage_bytes`, `next_scheduled_at`, `running_jobs`, `folder_ready`, `folder_problem`, `tools[]` (`pg_dump`, `pg_restore`, `tar`: `found`) |
| GET | `/backups/jobs/{job_id}` | any admin | `kind`, `status` (`queued`, `running`, `succeeded`, `failed`), `company`, `backup_id`, `safety_backup_id`, `step`, `error_code`, `error_message`. 404 `JOB_NOT_FOUND` |
| GET | `/backups/schedule` | any admin | `daily_time` (shop time), `keep_daily`, `keep_weekly`, `keep_monthly`, `next_scheduled_at` |
| PUT | `/backups/schedule` | Super Admin | 409 `BAD_TIME`, `BAD_RETENTION`. Audited |
| POST | `/backups {kind, company_id?, note?}` | Super Admin | 202 job. 409 `BACKUP_TOOLS_MISSING`, `BACKUP_FOLDER_UNAVAILABLE`, `BACKUP_JOB_RUNNING`, `COMPANY_REQUIRED` |
| POST | `/backups/upload` (multipart `file`) | Super Admin | A company `.tar.gz`, up to 200 MB. 409 `UPLOAD_NOT_TAR_GZ`, `UPLOAD_EMPTY`, `FILE_TOO_LARGE`, `BACKUP_INVALID`, `BACKUP_WRONG_COMPANY`, `BACKUP_SCHEMA_MISMATCH` |
| GET | `/backups/{id}/download` (`part=dump\|files`) | Super Admin | Streamed through the API; audited. 409 `BACKUP_NOT_VERIFIED`, `BACKUP_FILE_MISSING` |
| POST | `/backups/{id}/restore {company_id, confirm}` | Super Admin | `confirm` must be `RESTORE` (409 `CONFIRMATION_MISMATCH`). 202 job. 409 `BACKUP_WRONG_COMPANY`, `BACKUP_SCHEMA_MISMATCH`, `BACKUP_NOT_VERIFIED`, `BACKUP_FILE_MISSING`, `BACKUP_PLATFORM_RESTORE_CLI`, `BACKUP_JOB_RUNNING`. A failed job carries `BACKUP_CORRUPT`, `RESTORE_VERIFY_FAILED` or `BACKUP_FAILED` |
| DELETE | `/backups/{id} {confirm}` | Super Admin | `confirm` must be `DELETE`. 204. 409 `BACKUP_PROTECTED`, `BACKUP_RUNNING` |

**While a company is restored,** its routes answer **403 `TENANT_RESTORING`** (the other companies
carry on; `GET /tenant` stays open). New platform audit actions: `backup_create`,
`backup_download`, `backup_upload`, `backup_delete`, `backup_restore`, `backup_restore_failed`,
`backup_schedule_update`.

## Endpoints (Milestone 26: company data and numbering)

Super Admin only, **reads included**: Support gets 403 `PERMISSION_DENIED` on every route. No
amount is ever returned. `{id}` is a company; an unknown one is 404 `TENANT_NOT_FOUND`.

| Method | Path | Notes |
| --- | --- | --- |
| GET | `/tenants/{id}/data` | `company_name`, `total`, `items[]`: `key`, `label`, `count`, `tables[]` (`table`, `count`), `blocked_by[]` (`key`, `label`, `count`), `can_delete` |
| GET | `/tenants/{id}/data/preview?keys=a&keys=b` | `keys` omitted or `all`: everything. `tables[]`, `total`, `files`, `blocked[]`, `message`. 422 `UNKNOWN_DATA_KIND`, `NOTHING_SELECTED` |
| GET | `/tenants/{id}/data/{key}` | `columns` (four), `rows` (latest 25), `total`. 422 `UNKNOWN_DATA_KIND` |
| POST | `/tenants/{id}/data/delete {keys, confirm}` | `confirm` must be `DELETE` exactly. 200 `operation`, `kinds`, `tables[]`, `total`, `backup_id`, `series_reset[]` (`series`, `from_number`, `to_number`), `files_removed`. 409 `DATA_BLOCKED` (names the blocker), `SAFETY_BACKUP_FAILED`; 422 `CONFIRMATION_MISMATCH`, `UNKNOWN_DATA_KIND`; 400 `DATA_DELETE_FAILED` (nothing removed) |
| POST | `/tenants/{id}/data/delete-all {confirm, company_name, acknowledged}` | `DELETE`, the company's exact name and `true`. 422 `CONFIRMATION_MISMATCH`, `COMPANY_NAME_MISMATCH`, `ACKNOWLEDGEMENT_REQUIRED`; the 409 and 400 codes above |
| GET | `/tenants/{id}/numbering` | `items[]`: `location_id`, `location_code`, `doc_type`, `doc_label`, `financial_year`, `prefix`, `highest_existing`, `highest_number`, `configured_next`, `minimum_next`, `next_document`, `ahead_of_documents`, `suggested_next` |
| PATCH | `/tenants/{id}/numbering {location_id, doc_type, financial_year, next_number, reason}` | Returns the row. 409 `NUMBER_TOO_LOW`; 422 `REASON_REQUIRED`; 404 `LOCATION_NOT_FOUND`. Audited with old and new values |

New platform audit actions: `numbering_set`, `company_data_deleted`, `company_data_deleted_all`,
`company_data_delete_failed`.

## Endpoints (Milestone 29: the installable app and force update)

| Method | Path | What |
| --- | --- | --- |
| GET | `/tenant/manifest.webmanifest` | Open, like `/tenant`. The web app manifest (`application/manifest+json`, `Cache-Control: no-cache`) for the company at this address: `name`, `short_name`, `start_url`, `display: standalone`, `icons[]` (the logo first when there is one, then the Duolink mark). 404 `TENANT_NOT_FOUND` for an unknown address |
| GET | `/tenant` | Now also returns `app_generation` (integer), the platform's release generation |
| GET | `/admin/system/app-update` | Any admin role. `{generation, forced_at, forced_by, backend_version, backend_build}`; `forced_by` is a name |
| POST | `/admin/system/force-update {reason?}` | **Super Admin** (Support 403). `reason` up to 200 characters (422 above). Adds one to the generation, audited as `app_update_force` (generation, reason), and returns the same body as the GET |

The service worker never caches anything under `/api`.

## Endpoints (projects, B19)

Owner and accountant only; counter staff get 403 on every route (contract value is money they never see).

| Method | Path | What |
| --- | --- | --- |
| GET | `/projects?q=&status=` | Projects newest first: `id, name, party_id, party_name, site_id, site_name, contract_value, billed, progress_pct, start_date, end_date, on_hold, completed_on, status, notes`. `status` is `in_progress`, `at_risk`, `completed` or `on_hold`, worked out on each read |
| GET | `/projects/counts` | `{in_progress, at_risk, completed, on_hold, total}` for the dashboard cards |
| POST | `/projects` | `{name, party_id, site_id, contract_value, start_date, end_date?, notes?}`. 404 if the site is not the customer's; 422 `DATES_OUT_OF_ORDER`; 409 `PROJECT_EXISTS` |
| GET/PATCH | `/projects/{id}` | PATCH: `name, contract_value, start_date, end_date, clear_end_date, on_hold, completed` (true marks completed today, false reopens), `notes`. The customer and site never change |

`GET /invoices` rows also carry `amount_due` and `payment_status` (`paid`, `partial`, `unpaid`), and the list takes `payment_status=`.

## Endpoints (keyboard shortcuts, per user)

Any signed-in company role, for themselves only. Only changes are stored; the defaults live in the
app (SPEC §9).

| Method | Path | What |
| --- | --- | --- |
| GET | `/me/shortcuts` | `{items: [{action_id, combo}]}`: what the user changed, e.g. `go:/items` → `Alt+I`, `new` → `Alt+N` |
| PUT | `/me/shortcuts {items}` | Replaces the user's changes. `combo` is Alt (+ Shift) + one letter or digit, in any case and order (stored as `Alt+Shift+N`). 422 `INVALID_SHORTCUT` with `field` = the action id for a bad key, `Alt+D`/`Alt+F`/`Alt+E`, a repeated action or one key used twice; nothing is saved. An empty list restores every default |
| DELETE | `/me/shortcuts` | 204. Restores every default |

## Endpoints (Milestone 30: Razorpay online renewal)

Company side, `/subscription`. **Owner only** (403 otherwise). Orders and verify work while the
company is read-only (the exception list, M21). Nothing here carries a secret: `key_id` is
Razorpay's public key id. Money is a decimal string; the amount is always the server's.

| Method | Path | Role | What |
| --- | --- | --- | --- |
| GET | `/subscription` | Owner | `{online_renewal, plan_code, plan_name, status, access_state, expires_at, days_left, options[]}`. `options` (empty while `online_renewal` is false): `price_id`, `plan_*`, `duration_value`, `duration_unit`, `price`, `currency`, `is_current_plan`, `would_run_until` |
| POST | `/subscription/orders {price_id}` | Owner | 201 `{id, razorpay_order_id, key_id, amount, amount_paise, currency, name, description, company_name}`. 404 `PRICE_NOT_FOUND`; 409 `PRICE_NOT_OFFERED` (archived plan, inactive price, trial plan, under one rupee), `ONLINE_RENEWAL_OFF`, `NO_SUBSCRIPTION`; 502 `RAZORPAY_ERROR` |
| POST | `/subscription/verify {razorpay_order_id, razorpay_payment_id, razorpay_signature}` | Owner | `{applied, plan_name, status, access_state, expires_at, days_left}`. `applied: false` when the payment was already recorded (by the webhook, or a repeat). 400 `SIGNATURE_INVALID` (nothing recorded); 404 `ORDER_NOT_FOUND` (also another company's order); 409 `ONLINE_RENEWAL_OFF` |
| POST | `/subscription/webhook` | none (signed) | Razorpay's `payment.captured`, signed with `RAZORPAY_WEBHOOK_SECRET` in `X-Razorpay-Signature`. 200 `{status: applied \| duplicate \| ignored}`; 400 `SIGNATURE_INVALID` or `BAD_PAYLOAD`; 404 while no webhook secret is set |

`GET /tenant` gains `online_renewal` (the banner links to Plan & billing when true). Online
payments appear in `GET /admin/billing/payments` with `method: "razorpay"`, the Razorpay payment
id as `reference` and `recorded_by: "Online (Razorpay)"`; a Super Admin can reverse one like any
other. Recording a Razorpay payment by hand with a reference that is already recorded answers 409
`PAYMENT_REFERENCE_TAKEN`. Point the Razorpay webhook (`payment.captured`) at
`https://<api-host>/api/v1/subscription/webhook`.

## Endpoints (Milestone 22: support tickets)

Two sets. Neither carries an amount. Ticket numbers read `T-000012`. Categories: `sign_in`,
`billing`, `gst_eway`, `stock`, `printing`, `other`. Priorities: `low`, `normal`, `high`,
`urgent`. Statuses: `open`, `in_progress`, `waiting_on_company`, `resolved`, `closed`.

**Company side, `/support`.** Any signed-in role. The owner and accountant see every ticket of the
company; a counter user only their own (another's is 404 `TICKET_NOT_FOUND`). These work while the
company is read-only. Messages from Duolink always show `author_name` "Duolink Support".

| Method | Path | What |
| --- | --- | --- |
| GET | `/support/tickets?status` | `{items, total, limit, offset}`, newest activity first. A row: `id`, `number`, `subject`, `category`, `priority`, `status`, `raised_by_name`, `created_at`, `last_reply_at`, `unread` |
| GET | `/support/tickets/unread-count` | `{unread}`: tickets with a Duolink message not yet opened. The Help menu polls it every 60 s |
| POST | `/support/tickets {subject (3-200), category, priority = normal, body (1-5000)}` | 201 with the detail |
| GET | `/support/tickets/{id}` | The row plus `assigned_admin_name`, `closed_at`, `can_close` (you raised it and it is not closed) and `messages[]` (`id`, `author_kind`, `author_name`, `body`, `created_at`). Opening it marks it read |
| POST | `/support/tickets/{id}/reply {body}` | Returns a waiting or resolved ticket to `open`. 409 `TICKET_CLOSED` |
| POST | `/support/tickets/{id}/close` | Only the person who raised it: 403 `TICKET_NOT_YOURS`. 409 `TICKET_CLOSED` |

**Duolink side, `/admin/support`.** Any admin role, Support included, may reply and update (the
only admin writes Support may do).

| Method | Path | What |
| --- | --- | --- |
| GET | `/admin/support/tickets?status&priority&tenant_id&assigned=me\|unassigned&q&limit&offset` | `{items, total, limit, offset, counts}`. `limit` 1 to 200, default 50. `q` matches subject, number, company name or code. A row adds `tenant_id`, `tenant_name`, `tenant_slug`, `assigned_admin_id`, `assigned_admin_name`. `counts`: `open`, `in_progress`, `waiting_on_company`, `resolved`, `closed`, `urgent_open`, `unassigned` (the last two exclude resolved and closed); they ignore the `status` filter |
| GET | `/admin/support/tickets/{id}` | Row plus `closed_at` and `messages[]` with real author names. Opening it marks the company's messages read. 404 `TICKET_NOT_FOUND` |
| POST | `/admin/support/tickets/{id}/reply {body?, status?}` | At least one of the two (422 otherwise). A message alone moves `open` or `in_progress` to `waiting_on_company`. A message on a closed ticket needs a `status` (409 `TICKET_CLOSED`) |
| PATCH | `/admin/support/tickets/{id} {status?, priority?, assigned_admin_id?}` | Send only what changes; `assigned_admin_id: null` unassigns. 404 `ADMIN_NOT_FOUND` for an unknown or inactive admin |

`POST /support/tickets` and `/support/tickets/{id}/reply|close` are on the read-only exception
list (M21). Reply and update are audited as `support_reply` and `support_update` (ticket number,
status change, whether a message was sent; never the text).

## Endpoints (Milestone 23: owner-granted support access)

No amount in any answer. Three token types exist: a company user's `access`, a Duolink admin's
`platform`, and the new `support` token. Each API refuses the other two (401).

**Company side.** `/support-access` is the **owner in person**: a counter or accountant gets 403
`PERMISSION_DENIED`, and a support session gets 403 `SUPPORT_READ_ONLY`.

| Method | Path | What |
| --- | --- | --- |
| GET | `/support-access` | `{live, recent[], durations}`. A grant: `id`, `status` (`live`, `revoked`, `ended`), `starts_at`, `ends_at`, `seconds_left`, `include_costs`, `reason`, `ticket_id`, `ticket_number`, `granted_by_name`, `revoked_at`, `revoked_by_name` |
| POST | `/support-access/grants {duration_hours (1, 4, 24 or 72), include_costs = false, reason (3-300), ticket_id?}` | 201. Replaces a live grant (recorded revoked, its sessions end). 422 for another duration; 404 `TICKET_NOT_FOUND`. Open while the company is read-only |
| POST | `/support-access/revoke` | Ends the live grant now. 409 `NO_LIVE_GRANT`. Open while the company is read-only |
| GET | `/support-access/sessions` | The visits, newest first: `id`, `admin_name`, `reason`, `status` (`open`, `ended`, `stale`), `started_at`, `ended_at`, `end_reason`, `request_count`, `include_costs` |
| GET | `/support-access/sessions/{id}/events` | Method, path and `refused` of each request of one visit, oldest first |
| GET | `/support-session` | Under a support token only: `{session_id, company_name, admin_name, started_at, expires_at, grant_ends_at, include_costs, read_only}` (the banner) |
| POST | `/support-session/exit` | Under a support token only; the one write a support session may make. 204; the token answers 401 afterwards |

**Under a support token** every company route answers as for an owner, except: any POST, PUT,
PATCH or DELETE (and any GET that would write) answers 403 `SUPPORT_READ_ONLY`; a token for another
company's address, an ended or revoked session, an ended grant or a demoted admin answers 401
(`SUPPORT_SESSION_ENDED`). Cost and margin are absent unless the grant has `include_costs`.
`GET /auth/me` answers a support viewer (id 0, role `owner`, name "Duolink support: ...").

**Duolink side.**

| Method | Path | Role | What |
| --- | --- | --- | --- |
| GET | `/admin/tenants/{id}/support-access` | any admin | `{live, grant_id, starts_at, ends_at, seconds_left, owner_only_figures, reason, ticket_number, granted_by_name, open_sessions}` |
| POST | `/admin/tenants/{id}/support-session {reason (3-300)}` | Super Admin | 201 `{session_id, token, expires_at, entry_url}`. 409 `NO_SUPPORT_GRANT`; 409 `TENANT_NOT_OPEN`. The token lasts the earlier of 2 hours and the grant |
| GET | `/admin/audit/support-sessions?tenant_id&admin_id&limit&offset` | any admin | `{items[], total, open, stale, limit, offset}`: the Company access tab. A row: `tenant_slug`, `admin_name`, `reason`, `status`, `started_at`, `expires_at`, `ended_at`, `end_reason`, `request_count`, `owner_only_figures` |

Audit: `support_session_start` and `support_session_end` (platform), `support_enter` and
`support_exit` (company), never carrying the token.

## Endpoints (Milestone 27: GSP and GSTIN lookup)

Duolink side, `/admin/integrations`. `{kind}` is `gsp` or `gstin_lookup`. No answer carries a
credential: a saved key shows as `key_last4`.

| Method | Path | Who and notes |
| --- | --- | --- |
| GET | `/admin/integrations` | Any admin. Both integrations: status, which settings are in force (`source`), limits, last success and failure |
| PUT | `/admin/integrations/{kind}` | Super Admin. Connect or update `{provider, base_url, client_id?, client_secret?, username?, password?, api_key?}`; a blank credential keeps the saved one. 409 `INTEGRATION_KEY_MISSING`, `INTEGRATION_KEY_INVALID`, `INTEGRATION_KEY_MISMATCH`, `CREDENTIALS_MISSING`, `KEY_TOO_SHORT`, `BASE_URL_REQUIRED`, `BASE_URL_INVALID`, `BASE_URL_NOT_HTTPS`, `FAKE_NOT_IN_PRODUCTION` |
| POST | `/admin/integrations/{kind}/test` | Super Admin. One live call; a failure is 200 with `ok: false` and an `error_code` |
| POST | `/admin/integrations/{kind}/disconnect` | Super Admin. 409 `NOT_CONNECTED` |
| PATCH | `/admin/integrations/{kind}/limits` | Super Admin. `{daily_limit, monthly_limit, warn_at_percent, cache_hours}`; 409 `LIMIT_DAILY_OVER_MONTHLY` |
| GET | `/admin/integrations/usage` | Super Admin. Today, week and month by outcome |
| GET | `/admin/integrations/{kind}/companies` | Super Admin. Per-company calls this month, `near_limit`, `over_limit` |
| GET | `/admin/integrations/{kind}/failures` | Super Admin. Last 50 failed calls: operation, company, `error_code`; no bodies |
| POST | `/admin/integrations/gstin-lookup {gstin}` | Super Admin. Registry details for onboarding; no company limit |

Company side:

| Method | Path | Who and notes |
| --- | --- | --- |
| POST | `/parties/gstin-lookup {gstin}` | Owner, counter. `{legal_name, trade_name, address, state_code, status, cached, lookups_left_today, near_limit}`. 429 `GSTIN_LOOKUP_LIMIT`; 502 with the provider's code |

Actions audited: `integration_connect`, `integration_test`, `integration_disconnect`,
`integration_limits`, `gstin_lookup`.

## Endpoints (Milestone 28: bill templates)

All under `/api/v1/admin/tenants/{tenant_id}/bill-templates` (404 `TENANT_NOT_FOUND` for an
unknown company). Support reads and previews; every other write needs a Super Admin (403
`PERMISSION_DENIED`). Uploaded HTML is data with a placeholder grammar, never a Jinja template.
No answer carries a figure from the company's books.

| Method | Path | What |
| --- | --- | --- |
| GET | `/field-registry` | `{fields[], formats, slots, required, limits}`. A field: `key`, `group`, `description`, `sample`, `slots`, `image`. `required` is what each slot may not leave out |
| GET | `` (list) | `{templates[], secondary_logo}`, slot then newest version first. A template: `id`, `slot`, `name`, `version`, `is_active`, `used` (an issued document points at it), `html_bytes`, `images`, `removed`, `uploaded_by_name`, `created_at`, `activated_at` |
| POST | `` (upload, multipart: `slot`, `name`, `html`, `images[]`) | 201 with the template and its `diagnostics`. Not active until activated. 409 `TEMPLATE_MISSING_FIELDS` (with `missing_fields`), `TEMPLATE_WORDING`, `TEMPLATE_EMPTY`, `TEMPLATE_NOT_UTF8`, `TEMPLATE_TOO_LARGE`, `TEMPLATE_TOO_DEEP`, `TEMPLATE_TOO_BIG`, `TEMPLATE_NAME`, `SLOT_UNKNOWN`, `ASSET_NAME`, `ASSET_EMPTY`, `ASSET_TOO_LARGE`, `ASSET_TYPE`, `ASSET_DUPLICATE`, `ASSET_TOO_MANY` |
| GET | `/{id}` | One template. 404 `TEMPLATE_NOT_FOUND` |
| GET | `/{id}/diagnostics` | `unknown`, `other_slot`, `outside_rows`, `in_styles`, `item_rows`, `hsn_rows`, `images`, `missing_images`, `unused_images`, `page_size`, `removed`, `missing_fields`, `warnings` |
| POST | `/{id}/preview` | `application/pdf` drawn from sample data. A read: Support may call it |
| POST | `/{id}/activate` | New documents of the slot use it; the slot's previous design is stood down |
| POST | `/{id}/deactivate` | New documents of the slot use the built-in layout again |
| DELETE | `/{id}` | 204. 409 `TEMPLATE_IN_USE` (a document was issued with it), 409 `TEMPLATE_ACTIVE` |
| PUT | `/secondary-logo` (multipart `file`) | PNG or JPEG up to 2 MB. Returns the list. Designs no document uses follow it |
| DELETE | `/secondary-logo` | Removes it, the same way |

Documents pin the design at issue time (`bill_template_id`), so the existing PDF routes
(`/invoices/{id}/pdf`, `/quotes/{id}/pdf`, `/credit-notes/{id}/pdf`, `/debit-notes/{id}/pdf`) are
unchanged and reprint on the pinned design. Audited as `bill_template_upload`,
`bill_template_activate`, `bill_template_deactivate`, `bill_template_delete`,
`secondary_logo_set` and `secondary_logo_remove`.

## Endpoints (Milestone 19: user support tools)

Same address and token as Milestone 16. Writes need a **Super Admin**; Support reads (403
`PERMISSION_DENIED` otherwise). Every action is in the platform audit log and in the company's own
(as `Duolink: <admin>`). A removed account answers 409 `USER_REMOVED` to every change.

| Method | Path | Role | What |
| --- | --- | --- | --- |
| GET | `/admin/users?q&tenant_id&role&active&locked&never_signed_in&include_removed&limit&offset` | any admin | `q` matches username, full name, company name or code. The booleans are `true` or `false`. Ordered by company, then username. Rows carry `mobile`, `must_change_password`, `removed_at` |
| PATCH | `/admin/users/{id} {full_name?, mobile?, username?, role?, reason}` | Super Admin | Send only what changes; null `mobile` clears it. `reason` required (422). 409 `USERNAME_TAKEN`, `LAST_OWNER`, `COUNTER_NEEDS_LOCATION`, `USER_REMOVED` |
| POST | `/admin/users/{id}/reset-password` | Super Admin | `{temporary_password}`, shown once. Ends every session; the user must change it (403 `PASSWORD_CHANGE_REQUIRED` until then). 409 `USER_REMOVED` |
| GET | `/admin/users/{id}/sessions` | any admin | Live sessions, newest first: `[{id, device, user_agent, ip, signed_in_at, last_used_at, expires_at}]` |
| DELETE | `/admin/users/{id}/sessions/{session_id}` | Super Admin | 204. Ends that session only. 404 `NOT_FOUND` if it is not this user's, or already ended |
| POST | `/admin/users/{id}/remove {confirm_username, reason}` | Super Admin | Deactivate, end every session, set `removed_at`; the row is kept. 409 `CONFIRMATION_MISMATCH` (case-sensitive), `LAST_OWNER`, `USER_REMOVED` |
| POST | `/admin/users/{id}/deactivate`, `/activate`, `/unlock`, `/sign-out` | Super Admin | As before; `activate` and `unlock` on a removed account answer 409 `USER_REMOVED` |

Company side: `GET /users?include_removed=true` (owner) also lists removed accounts; by default
they are hidden. Users now carry `mobile` and `removed_at`.

## Endpoints (Milestone 18: company profile and onboarding)

Same address and token as Milestone 16. Writes need a **Super Admin**; Support reads (403
`PERMISSION_DENIED` otherwise).

| Method | Path | Role | What |
| --- | --- | --- | --- |
| GET | `/admin/tenants?q&status&plan&trial&expiring&sort&order&limit&offset` | any admin | `q` matches name, code, owner name or email, GSTIN. `trial` = `running\|ending\|ended\|none`; `expiring=true` = trial ends within 30 days; `sort` = `name\|created\|last_activity\|users`; `order` = `asc\|desc`. Rows carry `owner_name`, `city`, `state_code`, `last_activity_at` |
| POST | `/admin/tenants {name, slug, plan, trial_days?, start_active?, state_code, city?, legal_name?, registration_no?, shop_name = "Shop 1", shop_code = "S1", owner_username, owner_full_name, owner_email?, owner_mobile?, owner_password, require_owner_password_change = false}` | Super Admin | The whole onboarding form in one transaction. 201 with the company and `sign_in_url`. 409 `SLUG_TAKEN`, `SLUG_INVALID`, `TRIAL_CONFLICT`, `TRIAL_ON_PAID_PLAN`, `TRIAL_DAYS`; 422 for a bad GSTIN (check digit, or first digits not the state), shop code, email or mobile |
| GET / PATCH | `/admin/tenants/{id}` `{name?, plan?, max_users?, max_locations?, trial_ends_at?, owner_name?, owner_email?, owner_mobile?, city?, state_code?, notes?}` | read: any · write: Super Admin | Detail now also has the contact record, internal `notes`, `cancelled_at`, `cancelled_reason`. A blank contact field is cleared |
| GET | `/admin/tenants/{id}/usage` | any admin | `{users, shops, bills_7d, bills_30d, bills_90d, purchases_30d, attachments, attachment_bytes}`; counts only |
| GET | `/admin/tenants/{id}/seller-details` | any admin | `{legal_name, registration_no, pan, cin, address, state_code}`; `registration_no` is the GSTIN |
| PATCH | `/admin/tenants/{id}/seller-details {legal_name?, registration_no?, pan?, cin?, address?, state_code?, reason}` | Super Admin | Send only what changes; null clears `registration_no`, `pan`, `cin`. `reason` required. Validated as the company's Settings form (422 `VALIDATION_ERROR`, `field` names the bad one). Written to the company's audit log as `Duolink: <admin>` and to ours with old and new values |
| POST / DELETE | `/admin/tenants/{id}/logo` (multipart `file`) | Super Admin | As the owner's own upload: square PNG or plain SVG, up to 200 KB. 4xx `LOGO_NOT_SQUARE`, `LOGO_SVG_UNSAFE`, `FILE_TYPE_NOT_ALLOWED`, `FILE_TOO_LARGE` |
| POST | `/admin/tenants/{id}/cancel {reason}` | Super Admin | Close the company: sessions end, sign-in answers 403 `TENANT_CANCELLED`, data kept. 409 `ALREADY_CANCELLED` |
| POST | `/admin/tenants/{id}/reactivate {reason?}` | Super Admin | Undo a suspension, or reopen a cancelled company (reason required: 409 `REASON_REQUIRED`). 409 `NOT_SUSPENDED` |
| POST | `/admin/tenants/{id}/suspend {reason}` | Super Admin | As before; 409 `ALREADY_SUSPENDED`, or `ALREADY_CANCELLED` for a closed company |

Company side: `GET /auth/me` and the sign-in answer now carry `must_change_password`. While it is
true, every call except `/auth/me`, `/auth/change-password` and `/auth/logout` answers 403
`PASSWORD_CHANGE_REQUIRED`; `POST /auth/change-password` answers 409 `PASSWORD_UNCHANGED` for the
same password. `PUT /settings` and `GET /settings` carry optional `pan` and `cin` (422 if invalid,
or if the PAN is not characters 3 to 12 of the GSTIN).

Company side: `GET /tenant/plan` (owner) → `{plan, status, trial_ends_at, users, max_users,
locations, max_locations}`. Adding a user or a shop beyond the plan answers 409
`PLAN_USER_LIMIT` / `PLAN_LOCATION_LIMIT`.

## Endpoints (FM10: orders, receipts, match report, lost sales)

| Method | Path | Who |
| --- | --- | --- |
| POST | `/purchase-orders` (`supplier_id`, `location_id`, `order_date`, `expected_date`, `lines[item_id, unit, quantity, rate]`) | owner only |
| GET | `/purchase-orders?supplier_id=&open_only=` | owner (rates, value); counter (own shop) and accountant (quantities only) |
| GET | `/purchase-orders/{id}` | same |
| POST | `/purchase-orders/{id}/receipts` (`receipt_date`, `note`, `lines[order_line_id, quantity]`) | owner, counter (own shop, today) |
| GET | `/reports/match-exceptions?date_from=&date_to=&all_lines=` (30 days by default) | owner only |
| POST | `/lost-sales` (`location_id`, `item_id`, `quantity`, `unit`, `note`, `entry_date`) | owner, counter (own shop, today) |
| GET | `/lost-sales?date_from=&date_to=` (7 days by default) | owner (with `value`), counter (own shop, quantities) |
| GET | `/reports/fill-rate?period=2026-10` | owner (with `lost_value`), counter (own shop, quantities) |

`POST /purchases` gains `purchase_order_id` and `approval_ids` (an approval with action
`po_mismatch`), and each line gains optional `mfg_week` and `mfg_year` (cement only). The purchase
answer gains `purchase_order_id`, `purchase_order_number`, `match_approved` and per-line lots.
Invoice lines gain `lots` (label, week, year, quantity taken). Errors: `MATCH_EXCEPTION` (409,
`requires_owner_approval`; the message names quantities and rates in words, never a rupee value),
`APPROVAL_INVALID`, `ORDER_SUPPLIER_MISMATCH`, `ORDER_PLACE_MISMATCH`, `LOT_ONLY_CEMENT`,
`BAD_LOT`, `LINE_REPEATED`, `BAD_DATES`, `BACKDATE_NEEDS_OWNER`, `FUTURE_DATE`, `UNKNOWN_UNIT`,
`UNIT_NOT_WHOLE`, `FUTURE_PERIOD`. Settings gain `po_qty_tolerance_pct` and
`po_rate_tolerance_pct`. The accountant gets 403 on receipts, lost sales, fill rate and the match
report.

## Endpoints (FM8: profit cuts, ITC at risk)

| Method | Path | Who |
| --- | --- | --- |
| GET | `/reports/profitability?by=brand\|shop\|user\|item\|customer&period=2026-10&location_id=` | owner only |
| GET | `/gst/itc-at-risk?period=2026-10` | owner, accountant |

Counter staff get 403 on both; the accountant gets 403 on the profit cuts. Errors: `BAD_PERIOD`,
`FUTURE_PERIOD`, 422 for an unknown `by`. Profit cuts: each row has `net_sales`, `cogs`, `freight`,
`gross_profit`, `margin_pct`, `share_pct`, `tons` (items whose base unit is kg), `units` and
`unit_label` (everything else), `profit_per_ton`, `profit_per_unit` and `margin_per_base_unit`
(only when every line is in one base unit); a figure with nothing to divide by is `null`, never 0.
The report foot has `gross_profit_before_loss` (the rows added up), `stock_lost` and `gross_profit`
(equal to `/reports/pnl` for the same month and `location_id`), `profit_per_ton`, and
`contribution_per_ton`, which is `null` when any sale was by the bag or piece. ITC at risk:
`has_2b: false` with a `note` and `null` figures when no GSTR-2B is imported for the month;
otherwise `missing` (in books, not in 2B), `mismatches` (supplier reported less), `at_risk_total`,
`no_gstin_itc`, `payable_estimate`, `payable_if_unclaimed`, `payable_to_date` and `due_date`.

## Endpoints (FM7: period lock, bank statements, exceptions)

| Method | Path | Who |
| --- | --- | --- |
| GET | `/period-lock` | owner, accountant |
| PUT | `/period-lock` (`locked_through` or null, `reason`) | owner only |
| GET | `/period-lock/checklist?period=2026-10` | owner, accountant |
| GET | `/bank/accounts` | owner, accountant |
| POST | `/bank/accounts` (`name`, `account_no_last4`) | owner only |
| PATCH | `/bank/accounts/{id}` (`name`, `is_active`) | owner only |
| GET | `/bank/statements` | owner, accountant |
| POST | `/bank/statements` (multipart: `bank_account_id`, `file`) | owner, accountant |
| GET | `/bank/reconciliation?date_from=&date_to=&bank_account_id=` (30 days by default) | owner, accountant |
| GET | `/reports/exceptions?date_from=&date_to=` (30 days by default) | owner only |

Counter staff get 403 on all of them; the accountant gets 403 on the exception report and on every
write except the statement upload. Errors: `PERIOD_LOCKED` (409, from any route that dates a
document), `LOCK_IN_FUTURE`, `LOCK_UNCHANGED`, `STATEMENT_IMPORTED` (the same file twice),
`STATEMENT_UNREADABLE` (the message names the first bad lines; nothing is imported),
`STATEMENT_EMPTY`, `ACCOUNT_INACTIVE`, `DUPLICATE_NAME`, `BAD_RANGE`, `RANGE_TOO_LONG`. Settings
gain `bank_match_days`, `exception_round_amount`, `exception_count_days`,
`exception_returns_count`, `exception_returns_days`, `exception_cash_near_pct` and
`exception_shortage_count` (zero switches a rule off); `locked_through` is read-only there.
The audit log gains the entity `period_lock` (action `override`; changes: `from`, `to`, `reason`,
`reopens`).

## Endpoints (FM6: inventory analytics, stock value, shortages)

| Method | Path | Who |
| --- | --- | --- |
| GET | `/inventory/analytics` | owner |
| GET | `/inventory/fifo-age` | owner |
| GET | `/inventory/nrv` | owner, accountant |
| GET | `/inventory/writedowns?date_from=&date_to=` | owner, accountant |
| POST | `/inventory/writedowns` (`location_id`, `item_ids`, `note`) | owner only |
| GET | `/inventory/shrinkage?date_from=&date_to=` (90 days by default) | owner, accountant |

Counter staff get 403 on all of them. Errors: `NO_MARKET_RATE`, `NOTHING_TO_WRITE_DOWN`,
`WRITEDOWN_DISABLED`, `DUPLICATE_ITEM` (409), `BAD_RANGE`. Analytics fields are `null` with
`enough_data: false` (fewer than 30 days of history). Items gain `lead_time_days` and
`safety_days`, parties `lead_time_days` (all optional); settings gain `default_lead_time_days`,
`default_safety_days`, `fsn_fast_min_days`, `nrv_selling_cost_pct`, `nrv_writedown_enabled`. The
P&L gains `write_downs`, taken off `net_profit`.

## Endpoints (FM5: working capital, receivables, write-offs)

| Method | Path | Who |
| --- | --- | --- |
| GET | `/reports/working-capital?period=2026-09&trend=true` | owner |
| GET | `/reports/receivables` | owner (with `provision`, `provision_pct`), accountant (without); counter 403 |
| GET | `/write-offs?party_id=&date_from=&date_to=` | owner, accountant |
| POST | `/write-offs` (`location_id`, `party_id`, `amount`, `reason`) | owner only |

Errors: `BAD_PERIOD`, `FUTURE_PERIOD`, `WRITEOFF_TOO_MUCH` (409, more than the customer owes),
`NOT_A_CUSTOMER` (409). Working capital day counts are `null` when there is nothing to divide by
and `enough_data` is false with fewer than 7 days of bills ("Not enough data yet"). The P&L gains
`bad_debts`, taken off `net_profit`. Settings gain `provision_pct_current`, `provision_pct_1_15`,
`provision_pct_16_30`, `provision_pct_31_60`, `provision_pct_over_60`.

## Endpoints (FM4: Tally export)

| Method | Path | Who |
| --- | --- | --- |
| GET | `/tally/ledgers` | owner, accountant |
| PUT | `/tally/ledgers` (`company`, `names{purpose: name}`) | owner, accountant |
| GET | `/tally/preview?date_from=&date_to=` | owner, accountant |
| GET | `/tally/export?date_from=&date_to=&masters=true` (XML download) | owner, accountant (403 for counter) |

The preview returns voucher counts and debit totals per type and the checks (`receivable`,
`payable`, and for whole months `gstr1_taxable`, `gstr1_cgst`, `gstr1_sgst`, `gstr1_igst`,
`itc_cgst`, `itc_sgst`, `itc_igst`), each with `vouchers`, `report` and `ok`. Errors: `BAD_RANGE`,
`RANGE_TOO_LONG`, `EXPORT_MISMATCH` (a check failed; nothing is exported), `UNKNOWN_LEDGER`,
`DUPLICATE_LEDGER_NAME`.

## Endpoints (FM3: labelled rate overrides)

| Method | Path | Who |
| --- | --- | --- |
| POST | `/invoices` and `/invoices/preview`: line field `rate_override` (price per `unit`) now needs `rate_override_reason` | owner; counter only with a `discount` approval |
| GET | `/reports/rate-overrides?period=2026-10&location_id=` | owner (403 for counter and accountant) |

The saved line returns `rate_source: "override"` and `rate_override_reason`. Errors:
`OVERRIDE_REASON` (409, no reason), `DISCOUNT_NEEDS_OWNER` (409, counter without approval),
`BAD_PERIOD`, `FUTURE_PERIOD`. The report returns `lines`, `unpriced`, `cut`, `raised`, `net`,
`discounts`, `leakage`, `realisation_pct` (null with no hand-priced bills), `by_user` and `rows`.

## Endpoints (FM2: stock adjustments, ITC to reverse)

| Method | Path | Who |
| --- | --- | --- |
| GET | `/stock/dashboard`: items in stock by place and category, out of stock, to reorder | all roles; stock value, dead stock and values per place and category only for the owner |
| GET | `/stock-adjustments?location_id=&date_from=&date_to=` (this month by default) | all roles (counter: own shop); values, totals by reason and ITC only for the owner |
| GET | `/stock-adjustments/{id}` | as above |
| POST | `/stock-adjustments` (`reason`, `lines[{item_id, quantity, unit, direction}]`, `approval_ids`) | owner (any place, may back-date); counter: own shop, today; above `adjustment_approval_limit` needs a `stock_adjustment` approval (409 `ADJUSTMENT_NEEDS_OWNER`) |
| GET | `/reports/itc-reversal?period=2026-10` | owner, accountant |

Reasons: `breakage`, `damage`, `theft`, `free_sample`, `weighbridge_loss` (out only),
`weighbridge_gain` (in only), `count_correction` (either; `direction` required). Errors:
`WRONG_DIRECTION`, `DIRECTION_REQUIRED`, `DUPLICATE_ITEM`, `INSUFFICIENT_STOCK`,
`UNIT_NOT_WHOLE`, `UNKNOWN_UNIT`, `BACKDATE_NEEDS_OWNER`, `FUTURE_DATE`, `DAY_CLOSED`. The P&L
gains `stock_loss` (adjustments and counts, net), taken off gross profit and contribution.
Settings gain `adjustment_approval_limit` (₹10,000) and `itc_reverse_shortages` (true).

## Endpoints (FM1: cash book, expenses, profit and loss)

| Method | Path | Who |
| --- | --- | --- |
| GET | `/expense-categories` (`include_inactive` for the owner) | all roles |
| POST · PATCH | `/expense-categories` · `/expense-categories/{id}` | owner |
| GET | `/cash-book?location_id=&date_from=&date_to=` (today by default) or `?all_time=true`; returns totals and `months` | owner, accountant; counter: own shop |
| POST | `/cash-book` | owner; counter: expenses and bank deposits at own shop, today only; expenses above `expense_approval_limit` need an `expense` approval (409 `EXPENSE_NEEDS_OWNER`) |
| POST | `/cash-book/{id}/reverse` (`reason`) | owner |
| GET | `/reports/pnl?period=2026-10&location_id=` | owner |
| GET | `/kpis/definitions` | all roles (owner-only metrics only for the owner) |

Errors: `CASH_ONLY` (deposit or withdrawal not in cash), `CATEGORY_REQUIRED`,
`CATEGORY_NOT_ALLOWED`, `CATEGORY_INACTIVE`, `BACKDATE_NEEDS_OWNER`, `FUTURE_DATE`, `DAY_CLOSED`,
`ALREADY_REVERSED`, `IS_REVERSAL`, `BAD_PERIOD`, `FUTURE_PERIOD`. `/reports/today` gains
`net_sales_today` (excl. GST, net of returns); closing figures gain the cash-book lines
(`cash_expenses`, `bank_deposits`, `bank_withdrawals`, `owner_drawings`, `owner_capital`,
`paid_to_parties`, `cash_in`, `cash_out`).

## Endpoints (Milestone 14)

| Method | Path | Who |
| --- | --- | --- |
| GET | `/system/status` | owner |
| POST | `/system/verify?full=true\|false` | owner |

Every other route needs a sign-in; the only open ones are `/health`, `/health/ready`, `/tenant`,
`/auth/login`, `/auth/refresh` and `/auth/logout`, and at the admin address `/admin/auth/login`,
`/admin/auth/refresh` and `/admin/auth/logout`. All `/api` answers are `Cache-Control: no-store`.
A token is good only at its own company's address.

## Endpoints (Milestone 13)

| Method | Path | Who |
| --- | --- | --- |
| GET | `/gst/gstr1?period=2026-10` | owner, accountant |
| GET | `/gst/gstr1/export?period=&format=json\|xlsx` | owner, accountant |
| GET | `/gst/gstr3b?period=` | owner, accountant |
| POST | `/gst/gstr2b` (multipart: `period`, `file`) | owner, accountant |
| GET | `/gst/gstr2b?period=` | owner, accountant |

Codes: `BAD_PERIOD`, `GSTR2B_UNREADABLE`, `GSTR2B_EMPTY`.

## Endpoints (Milestone 12)

| Method | Path | Who |
| --- | --- | --- |
| GET | `/reports/today` | all roles; payables not for counter, profit owner only |
| GET | `/closings/preview?location_id=&closing_date=` | owner, accountant; counter: own shop. `profit` for the owner only |
| POST | `/closings` `{location_id, closing_date, counted_cash, opening_cash?, note?}` | owner, counter (own shop) |
| POST | `/closings/{id}/reopen` `{reason}` | owner |
| GET | `/closings` · `/closings/{id}/pdf` | owner, accountant; counter: own shop |
| GET | `/reports/profit?group=item\|customer\|site&date_from=&date_to=` | owner |
| GET | `/reports/sales-by-segment?start_year=` | owner, accountant |

New codes: `DAY_CLOSED`, `ALREADY_CLOSED`, `NOT_CLOSED`, `CASH_NOTE_REQUIRED`, `STORAGE_FAILED`,
`BAD_RANGE`, `RANGE_TOO_LONG`.

## Endpoints (Milestone 11)

| Method | Path | Who |
| --- | --- | --- |
| POST | `/attachments` (multipart: `ref_type`, `ref_id`, `kind`, `note?`, `file`) | owner; counter: own shop's purchases and bills |
| GET | `/attachments?ref_type=&ref_id=` · `/attachments/{id}/file` | owner, accountant; counter: own shop (not trips) |
| GET | `/schemes` (`party_id`, `alerts_only`) | owner, accountant |
| POST/PATCH | `/schemes` · `/schemes/{id}` | owner |
| POST | `/schemes/{id}/book-rebate` | owner |

Purchase lines accept `weight_note`; bill lines accept `slip_weight` and `weight_note`; both come
back with `weight_variance_pct`, `weight_flagged`, `weight_note`. Codes: `WEIGHT_NOTE_REQUIRED`,
`FILE_TYPE_NOT_ALLOWED` (400), `FILE_TOO_LARGE` (413), `FILE_EMPTY`, `TOO_MANY_FILES`,
`FILE_CORRUPT`, `TARGET_NOT_MET`, `REBATE_BOOKED`, `REBATE_ZERO`.

## Endpoints (Milestone 10)

| Method | Path | Who |
| --- | --- | --- |
| GET | `/invoices/{id}/eway-bill` · `/invoices/{id}/einvoice` | owner, accountant; counter: own shop |
| POST | `/invoices/{id}/eway-bill` `{distance_km, from_pincode, to_pincode, vehicle_no?}` | owner, counter (own shop) |
| POST | `/invoices/{id}/eway-bill/manual` `{number, vehicle_no?, valid_until?}` · `/eway-bill/vehicle` | owner, counter (own shop) |
| POST | `/invoices/{id}/eway-bill/cancel` `{reason}` · `/invoices/{id}/einvoice/cancel` | owner |
| POST | `/invoices/{id}/einvoice` `{from_pincode, to_pincode}` | owner, counter (own shop) |
| GET | `/eway-bills/pending` | owner, accountant, counter (own shop) |
| POST | `/eway-bills/batch` `{items:[{invoice_id, ...}]}` | owner, counter (own shop) |

The invoice PDF prints the live e-way bill number, and the IRN with its QR. Codes:
`EWAY_EXISTS`, `EWAY_NUMBER_USED`, `EWAY_CANCEL_WINDOW_CLOSED`, `EINVOICE_NOT_REQUIRED`,
`EINVOICE_EXISTS`, `EINVOICE_CANCEL_WINDOW_CLOSED`, `SELLER_GSTIN_MISSING`, `VEHICLE_INVALID`.
A provider failure is 502 (`GSP_TIMEOUT`, `GSP_DOWN`, `GSP_REFUSED`, `GSP_NOT_CONFIGURED`...).

## Endpoints (Milestone 9)

| Method | Path | Who |
| --- | --- | --- |
| GET | `/vehicles` (`include_inactive`) | owner, accountant |
| POST/PATCH | `/vehicles` · `/vehicles/{id}` | owner |
| GET | `/trips` (`invoice_id`, `vehicle_id`) | owner, accountant |
| POST | `/trips` `{vehicle_id, location_id, invoice_id?, purchase_id?, from_place, to_place, freight_amount}` | owner |
| GET | `/drop-ship/open-purchases?item_id=` (quantities only, no cost) | owner, counter |
| POST | `/drop-ship/links` `{sales_line_id, purchase_line_id}` | owner |
| GET | `/reports/drop-ship` | owner |

Invoice lines accept `purchase_line_id` for direct lines. The owner's invoice adds
`drop_ship_purchase` per line and `freight` (profit is after freight). `POST /payments` answers
with `warnings` (cash above the daily limit to one person). New codes: `LINK_*`,
`DIRECT_LINK_INVALID`, `LINK_NEEDS_DIRECT`, `VEHICLE_EXISTS`, `VEHICLE_INACTIVE`,
`TRIP_ONE_DOCUMENT`, `OWN_VEHICLE_FREIGHT`.

## Endpoints (Milestone 8)

| Method | Path | Who |
| --- | --- | --- |
| POST | `/credit-notes` `{invoice_id, reason, lines:[{line_id, quantity}], approval_ids}` | owner, counter (own shop); after the return window: owner or a `late_return` approval |
| GET | `/credit-notes` (`invoice_id`, `party_id`) · `/credit-notes/{id}` · `/credit-notes/{id}/pdf` | owner, accountant; counter: own shop |
| POST | `/invoices/{id}/cancel` `{reason?}` (optional; the screen sends none): a full credit note with `cancels_invoice`; the bill shows `cancelled_by` | owner |
| POST | `/debit-notes` `{purchase_id, reason, lines:[{line_id, quantity}]}` | owner |
| GET | `/debit-notes` (`purchase_id`, `party_id`) · `/debit-notes/{id}` · `/debit-notes/{id}/pdf` | owner, accountant |

Invoice lines now carry `returned_qty` (base units taken back so far). `quantity` in a return is
in the unit of the bill line. New error codes: `RETURN_WINDOW_CLOSED`, `RETURN_TOO_MUCH`,
`RETURN_LINE_REPEATED`.

## Endpoints (Milestone 7)

| Method | Path | Who |
| --- | --- | --- |
| POST | `/auth/pin` | owner (sets their approval PIN; needs their password) |
| POST | `/approvals` `{pin, action, reason, party_id}` | owner, counter |
| POST | `/payments` (`direction` received or paid, `allocations`, `Idempotency-Key`) | received: owner, counter at own shop; paid: owner |
| GET | `/payments` | owner, accountant; counter: own shop's receipts only |
| GET | `/parties/{id}/open-bills?account=` | signed in; payable side not for counter |
| POST | `/invoices` and `/invoices/preview` now take `payments` and `approval_ids` | owner, counter |

## Endpoints (Milestone 6)

| Method | Path | Who |
| --- | --- | --- |
| POST | `/invoices/preview` | owner, counter (own shop): prices, tax, stock and problems; nothing saved |
| POST | `/invoices` (`Idempotency-Key`) | owner, counter (own shop) |
| GET | `/invoices` (`q`, `party_id`, `date_from`, `date_to`) · `/invoices/{id}` · `/invoices/{id}/pdf` | owner, accountant; counter: own shop. Cost and profit: owner only |
| POST | `/quotes/preview` · `/quotes` `{kind: quotation\|proforma, location_id, party_id, site_id?, valid_until?, remark?, lines, approval_ids}` | owner, counter (own shop) |
| GET | `/quotes` (`kind`, `q`) · `/quotes/{id}` · `/quotes/{id}/pdf` | owner, accountant; counter: own shop |
| POST | `/invoices` with `quote_id` bills that quotation once | owner, counter (own shop) |

## Endpoints (Milestone 5)

| Method | Path | Who |
| --- | --- | --- |
| GET | `/rates/market?on=` · `/rates/market/{item_id}/history` · `/rates/resolve?item_id=&party_id=&on=` | signed in; cost, margin and suggestion for the owner only |
| PUT | `/rates/market` (`{effective_date, rates:[{item_id, rate, unit}]}`) | owner |
| GET/POST/PATCH | `/customer-rates` | owner |
| GET/PUT | `/margins` | owner |

## Endpoints (Milestone 4)

| Method | Path | Who |
| --- | --- | --- |
| GET | `/cost-components` · POST/PATCH (owner) | owner, counter read |
| POST | `/purchases/preview` | owner (landed cost, nothing saved) |
| POST/GET | `/purchases` · GET `/purchases/{id}` | enter: owner, counter (own shop, if allowed); read: all, counter's own shop only; money fields owner only |
| PUT | `/purchases/{id}` (body as POST): edit in place, same number; 409 `PURCHASE_PLACE_FIXED`, `PURCHASE_YEAR_FIXED`, `STOCK_ALREADY_USED`, `PURCHASE_HAS_RETURNS`, `PURCHASE_LOTS_SOLD`, `PURCHASE_HAS_DIRECT_SALE`, `DUPLICATE_BILL` | owner |
| DELETE | `/purchases/{id}`: 204; stock and payable reversed; 409 as PUT, plus `PURCHASE_HAS_TRIP` | owner |
| POST/GET | `/payments` (`Idempotency-Key` header) | create: owner; read: owner, accountant |
| POST/GET | `/transfers` · GET `/transfers/{id}` | owner, counter (out of own shop) |
| POST/GET | `/stock-counts` · GET `/{id}` · PUT `/{id}/lines` | owner, counter (own shop); rupee variance owner only |
| POST | `/stock-counts/{id}/post` | owner |

## Endpoints (Milestone 3)

| Method | Path | Who |
| --- | --- | --- |
| GET/POST | `/opening` · PATCH/DELETE `/opening/{id}` (drafts only) | owner |
| POST | `/opening/post` `{kinds: [...]}` | owner |
| GET | `/stock` (`location_id`, `q`, `include_zero`) | signed in; `avg_cost` and `value` for the owner only |
| GET | `/parties/{id}/statement?site_id=` | signed in; supplier payable side hidden from counter staff |
| GET | `/reports/dues?account=receivable\|payable` | receivable: all roles; payable: owner and accountant |

## Endpoints (Milestone 2)

| Method | Path | Who |
| --- | --- | --- |
| GET | `/items` (`q`, `category`, `include_inactive`) · `/items/{id}` | signed in; owner gets `min_margin` |
| POST/PATCH | `/items`, `/items/{id}` | owner |
| GET | `/items/{id}/convert?quantity=&from_unit=&to_unit=` | signed in |
| GET | `/items/import/template` · POST `/items/import?dry_run=true` (multipart `file`) | owner |
| GET | `/parties` (`q`, `kind=customer\|supplier`) · `/parties/{id}` | signed in |
| POST/PATCH | `/parties`, `/parties/{id}` | owner, counter (credit fields: owner only) |
| POST | `/parties/{id}/sites` · PATCH `/sites/{id}` | owner, counter |

## Endpoints (Milestone 1)

| Method | Path | Who |
| --- | --- | --- |
| GET | `/health`, `/health/ready` | anyone |
| POST | `/auth/login`, `/auth/refresh`, `/auth/logout` | anyone |
| GET | `/auth/me` · POST `/auth/change-password` | signed in |
| GET/POST | `/users` · GET/PATCH `/users/{id}` · POST `/users/{id}/reset-password` | owner |
| GET | `/locations` | signed in |
| POST/PATCH | `/locations`, `/locations/{id}` | owner |
| GET | `/settings` | signed in |
| PUT | `/settings` | owner |
| GET | `/tenant` | open, no sign-in: the business name (trade name, else legal name), tagline and `logo_url` (null without a logo), for the sign-in page and the app shell; nothing else from the settings is ever added |
| GET | `/tenant/logo` | open, no sign-in: the logo image; 404 without one. Served `nosniff` with `Content-Security-Policy: default-src 'none'; style-src 'unsafe-inline'; sandbox` |
| PUT | `/tenant/logo` | owner: multipart `file`, a square PNG (32–2048 px) or plain SVG, up to 200 KB (413 over; 400 for another type or an unsafe SVG; 409 for a file that is empty, not square or the wrong size). Returns the tenant |
| DELETE | `/tenant/logo` | owner: back to the initials tile. Returns the tenant |
| GET | `/audit-log` | owner |
