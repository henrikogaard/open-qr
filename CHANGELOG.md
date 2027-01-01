# Changelog

All notable changes to Open-QR will go here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
uses [semver](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Changed
- On openqr.xyz and its www alias, each dynamic visit offers a choice.
  Both choices keep the link usable. Opted-in visitors receive a private
  withdrawal receipt. Reports use daily summaries, exclude legacy scans
  and expire details after 30 days. Hosted scan webhooks are disabled.
- The generator shows the creator terms revision separately from the scan
  choice and the website statistics choice. A stale signed-in acceptance
  cannot be recorded for a newer hosted revision. New codes, including CSV
  and API requests, require current terms. Existing links keep working.
- [Migration 010 and rollout precautions](docs/hosted-scan-choice.md)
  explain the hosted cleanup and the separate policy for self-hosting.

## [1.5.0] — 2026-09-29

### Added
- **Static QR content types**: Wi-Fi, vCard contact, calendar event, plain
  text, email, SMS, and geo location codes with dedicated form fields
  (generator + edit page), payload validation/caps, and best-effort decode
  so API-created payloads pre-fill the edit form. Static codes encode their
  content directly — `/go/<code>` shows the payload for anyone typing the
  short URL by hand instead of redirecting.
- **Alternative targets (scheduling & A/B)**: dynamic QR codes can carry
  variant destinations — weight `0` makes a scheduled override that wins
  during its time window (e.g. live page during an event), weight `> 0`
  joins a proportional A/B split. Scans are attributed per variant on the
  stats page. Managed from the edit page; `PATCH /api/v1/qr/:code` accepts
  a `variants` array (replaced wholesale, every target URL runs the full
  safety pipeline).
- **Scan webhooks**: per-user endpoints receiving HMAC-SHA256-signed JSON
  scan events (`X-OpenQR-Signature`), fire-and-forget with per-hook delivery
  status on the dashboard. SSRF-guarded at registration *and* delivery
  (`GET/POST /api/v1/webhooks`, `PATCH/DELETE /api/v1/webhooks/:id`).
- **Weekly scan digest email** (opt-in per user, gated by admin
  `ENABLE_WEEKLY_DIGEST`): total scans plus top codes for the week, sent
  from the daily housekeeping run; toggle in the dashboard.
- **UTM parameter builder** in the generator and edit form — tags the
  destination URL for the receiving site's analytics with a live preview of
  the final URL.
- **Analytics depth**: approximate unique scans (`COUNT(DISTINCT ip_hash)`),
  date-range presets with hourly granularity on per-QR stats, and per-day
  campaign comparison sparklines on the dashboard
  (`GET /api/v1/campaigns/stats?days=`).
- **Print-quality PNG export**: browser-side SVG rasterization at 400/800/
  1200/2000 px with sensible download filenames (`<short-code>-<size>px.png`).
- **Logo center images in the UI**: the previously API-only `centerType:
  "image"` styling is now exposed in the generator and edit page.
- `DEFAULT_TEMPLATE` and `DEFAULT_ERROR_CORRECTION` admin settings are now
  actually applied as generator defaults (they were seeded but never read).
- **Dashboard overview**: headline tiles (codes, active/protected counts,
  scans per 7/30 days and all time) plus a recent-scan activity feed with
  timezone-stable relative times, served from a single aggregate query.
- **First-run checklist** on the dashboard (create → test-scan → stats →
  protect a code) with dismiss-to-literal storage; disappears on its own
  once every step is done.
- **Dashboard scale tools**: sort by newest/oldest/scans/A–Z, a compact
  table view alongside the card grid, and load-more pagination.
- **Print sheet** per code (`/dashboard/qr/:code/print`): exact-size
  (20–50 mm) print-ready QR with optional caption, driven by a new
  `?format=svg` mode on the image endpoint.
- **Stats legibility**: hover tooltips on the scan series (replacing
  native `title` attributes) and proportion bars behind the country,
  device, and variant breakdown rows.
- **Variant split bar** in the editor — stacked preview of A/B weights
  including the main-URL fallback share, updating live as weights change.
- **Generator conveniences**: the form persists as a browser draft
  (refresh-safe, passwords and one-shot fields excluded, "Clear form"
  button) and submits with ⌘/Ctrl+Enter.
- **Edit-page test link**: "Open destination" (dynamic) or "View /go page"
  (static) next to the save controls.
- Admin panel shows a loading state instead of a blank flash while its
  client-side fetches resolve.
- SVG favicon (the app previously shipped none — every page load 404'd on
  `/favicon.ico`).

### Changed
- The QR password gate submits as a POST form action and plants a
  path-scoped, HMAC-signed 10-minute cookie — passwords no longer ride in
  the query string (browser history / proxy logs).
- `GET /api/v1/qr/:code/stats` accepts `from`, `to`, `granularity=day|hour`
  and returns `series` (ascending, with per-bucket uniques), `byVariant`,
  and `uniqueScans`; `dailyScans`/`byCountry`/`byDevice` are superseded by
  the range-aware shapes.
- Dev-mode (no mail provider) OTP logging now goes through the generic mail
  console path: `[DEV MODE] email to <addr> — <subject>\n<body>`.

### Security
- Webhook deliveries no longer follow redirects blindly: every hop is
  re-validated against the SSRF guard, so a public endpoint that 302s to
  loopback/metadata addresses can't use the app as a delivery proxy or a
  port-scanning oracle.
- The `/go/` password gate is throttled (10 attempts per 5 minutes per
  IP+code) — previously unlimited guesses, each costing the server a full
  PBKDF2 run.
- Security headers on every response: CSP (nonce-based script policy,
  Plausible-aware), `X-Content-Type-Options`, `X-Frame-Options`,
  `Referrer-Policy`, `Permissions-Policy`, HSTS.
- Session ids are now stored hashed (like API keys); a leaked database no
  longer hands over active sessions. Migration `009` invalidates existing
  sessions — everyone logs in again once after upgrading.
- Scan `ip_hash` values are keyed with a per-install pepper instead of raw
  SHA-256, so a leaked DB can't be dictionary-attacked across the IPv4
  space. Unique-scan counts treat pre/post-upgrade hashes as distinct
  devices for the boundary scan.
- Password hashing ratcheted from PBKDF2 120k to 600k iterations
  (OWASP guidance); existing gates rehash transparently on successful
  entry.
- CSV export neutralizes spreadsheet formula injection (cells starting
  with `=`, `+`, `-`, `@`).

### Upgrade notes
- Run `npm run db:migrate` (migration `008` adds `qr_codes.kind`, the
  `qr_variants` + `webhooks` tables, `scan_logs.variant_id`, and the digest
  columns on `users`). `db:init` remains idempotent and seeds
  `ENABLE_WEEKLY_DIGEST`.

## [1.4.0] — 2026-09-22

### Added
- Proof-of-work human verification on the login/OTP form (self-hosted,
  no third-party widget), with an admin toggle
  (`ENABLE_SIGNUP_CAPTCHA`, default on) and a honeypot field.
- Stale-account purge: users with no QR codes, API keys, or sessions are
  deleted after `PURGE_STALE_USERS_DAYS` (default 30, 0 disables); admins
  are exempt. Runs with the new cleanup sweep at startup and daily.
- Cleanup sweep for expired sessions and used/expired OTP codes.
- Active session management: per-account session list (device class,
  created/expiry) and a "log out everywhere" action
  (`GET`/`DELETE /api/v1/auth/sessions`).
- Anonymous QR codes are claimable: creations made while logged out carry a
  cookie-held claim token, and the dashboard offers to add them to the
  account on next login (`POST /api/v1/qr/adopt`).
- Self-service CSV export of a user's QR codes and scan logs
  (`GET /api/v1/export?type=codes|scans`), linked from the dashboard.
- `npm run db:backup` — online SQLite backup script (WAL-aware, safe on a
  live instance), plus expanded backup/restore docs including Litestream.
- Human-scan analytics: bot/crawler hits are still logged but excluded from
  scan counts, daily charts, country breakdowns, and admin headline numbers
  (the admin device breakdown keeps them visible).
- ESLint, Prettier, a `check` script, Node engines pinning, and a GitHub
  Actions CI workflow (lint, typecheck, unit tests, build, e2e).

### Changed
- Accounts are now created when the OTP is **verified**, not when it is
  requested — bots can no longer mass-create empty accounts by spamming
  the OTP-send endpoint.
- Rate limiting and OTP throttling prefer `CF-Connecting-IP` /
  `X-Forwarded-For` over the socket address, so visitors behind a
  reverse proxy no longer share a single bucket.
- QR API and dashboard responses no longer include `password_hash`
  (a `hasPassword` flag is exposed instead).
- QR PNG rendering now rasterizes the SVG layout with `@resvg/resvg-js`
  (prebuilt binaries) instead of node-canvas — one layout implementation for
  both formats, and the Docker image no longer needs the cairo/pango/jpeg
  stack (a small font package remains for center-text rendering).
- Migration SQL is embedded in the server bundle at build time instead of
  being read from `process.cwd()/src/...`; the Docker image no longer ships
  a `src/` tree.
- E2E coverage extended to OTP login/logout, admin authorization, session
  listing, anonymous claiming, CSV export, and captcha enforcement.

### Security
- Session and claim cookies now carry the `Secure` flag only when HTTPS is
  provable (direct TLS socket or a configured `PROTOCOL_HEADER`).
  adapter-node currently defaults `url.protocol` to `https` when
  `PROTOCOL_HEADER` is unset, which silently broke login on bare-HTTP
  self-hosted deployments (browsers drop `Secure` cookies over http).
- SSRF guard for QR center-image fetches: private/loopback/link-local
  targets rejected, redirects re-validated per hop, content-type and
  size capped on both the PNG and SVG paths.
- QR create/update endpoints return HTTP 400 for malformed JSON bodies
  instead of a 500.
- The abuse-report form action is rate limited (5/min per client), closing
  a spam channel that bypassed the `/api/*` limiter.
- Dependency refresh: `npm audit` now reports 0 vulnerabilities (includes
  nodemailer 8 → 10).

### Fixed
- Migration 006 adds cascading deletes (scan logs with their QR code,
  sessions/API keys/presets/campaigns with their user) and an `email`
  column on `otp_codes`. Previously, deleting a QR code with scan history
  failed with a foreign-key error; it now cascades.
- Migration runner wraps each migration in a transaction (SQL and
  bookkeeping commit together).
- Fresh checkouts work out of the box: the standard `prepare` hook
  regenerates `.svelte-kit/tsconfig.json` after install, and the app
  creates its `data/` directory on first open instead of crashing.

## [1.3.0] — 2026-07-07

### Fixed
- Restored documented first-user admin bootstrap as the default behavior, with
  `OPENQR_AUTO_PROMOTE_FIRST_USER=false` as an explicit opt-out.
- OTP send throttling now checks the client-address bucket before the email
  bucket, so blocked IPs cannot consume another address's OTP quota.
- OTP send failures now only return a generic success response for expected
  OTP throttling; unexpected mail, database, or runtime failures are no longer
  silently swallowed.
- OTP send IP throttling now uses SvelteKit's trusted client-address source
  instead of parsing the raw `X-Forwarded-For` header in the route.

## [1.2.0] — 2026-05-27

### Added
- Per-QR analytics pages with daily scans, country/device breakdowns, and recent scan events.
- Campaign grouping for QR codes, including dashboard campaign summaries and filters.
- Optional custom slugs with admin-only enforcement by default.
- Public abuse-report flow and an admin report review queue.
- Optional destination interstitial before redirecting scanners.
- Admin privacy profile showing enabled external processors and privacy-notice guidance.
- Public `/status` page and `/api/v1/status` operational endpoint.
- Optional external URL reputation checks for Google Web Risk, URLhaus, PhishTank, and Spamhaus DBL.
- Optional Plausible Analytics integration with configurable domain and script URL.

### Changed
- QR preview/rendering now validates the target URL separately from the generated local short URL, so localhost previews are not blocked by IP-literal target protection.
- `db:init` now seeds the full runtime settings set, including the v1.2.0 feature flags.
- Privacy copy now says integrations are disabled by default and operator-controlled, rather than claiming no third parties can ever be enabled.

## [1.1.0] — 2026-05-26

Initial public release. Open-QR is now considered ready to run as a
multi-user hosted instance; the reference deployment lives at
[openqr.xyz](https://openqr.xyz).

### Added
- **Terms of Use page** at `/terms`, GDPR-friendly with an explicit
  prohibited-uses list (CSAM, malware, phishing, fraud, regulated goods,
  IP infringement, harassment, NCII, spam).
- **Terms acceptance gate** on the QR generator. Logged-in users persist
  acceptance against `terms_accepted_version`; anonymous users persist
  the same value in `localStorage`. Bumping `TERMS_VERSION` re-prompts
  everyone.
- **Resend email provider** as a first-class alternative to SMTP. Set
  `RESEND_API_KEY` and OTP emails go through Resend's HTTP API.
- **`MAIL_FROM`** env var as the provider-neutral `From:` address.
  `SMTP_FROM` still accepted as a fallback.
- **`PROTOCOL_HEADER` / `HOST_HEADER` / `ADDRESS_HEADER`** documented for
  reverse-proxy deployments so `Secure` cookies and rate-limit keying
  reflect user-facing values.
- **`MAX_QR_PER_USER` quota** enforced on every creation path including
  bulk import.
- **Bulk import caps**: 512 KB body, 1000 rows per request.
- **URL scheme allow-list**: `http`, `https`, `mailto`, `tel`, `sms` only.
  `javascript:`, `file:`, `data:`, `ftp:` are now rejected at every entry
  point including the live preview.
- **Style presets and copy-from-existing-QR** for logged-in users, in
  the create flow.
- **Live preview** in both the create and edit flows. Style changes redraw
  the QR without persisting until the user clicks Generate / Save.
- **Country and device-class breakdowns** in admin analytics. Country is
  derived from upstream-proxy headers (Cloudflare, Vercel, Fly, Netlify);
  device class is derived from User-Agent before it's hashed.
- **Bot detection** — Slack, WhatsApp, Telegram, and search-engine
  crawlers are classified as `bot` and surfaced separately in stats.
- **API keys**: issue and revoke tokens from the dashboard; accepted as
  `Authorization: Bearer oqk_…` or `X-API-Key: oqk_…` on `/api/*`.
- **CSV bulk import** at `/dashboard/bulk` with per-row results.
- **Rate limiting** on `/api/*` (per user / per IP-hash, sliding 60s
  window), 429 with `Retry-After` + `X-RateLimit-*` headers.
- **LICENSE** (MIT) and **CONTRIBUTING.md** added to the repo root.

### Changed
- **Cookie `Secure` flag** is now set only when the request is actually
  HTTPS. Previously hardcoded `true`, which silently broke login on
  local HTTP installs.
- **SVG export** now renders the decorative border, center text, and
  center image — previously these only appeared in PNG output. Center
  images are fetched and base64-inlined so the SVG is self-contained.
- **QR images encode the short URL** (`/go/<code>`) rather than the raw
  target. Scans now route through the redirector and get logged. Existing
  QR images created before this change still encode the direct target.
- **Templates actually do something** — `rounded`, `minimal`, `colorful`,
  `dark` now render visually distinct module shapes / colour treatments.
  Previously the field was stored but ignored by the renderer.
- **scan_logs** now populates `country` and a new `device_class` column.
  Migration 002 adds the column on upgrade.
- **`SMTP_PORT=465`** now correctly uses implicit TLS; other ports use
  STARTTLS.

### Removed
- **`SESSION_SECRET`** env var. It was declared in `.env.example` and
  `docker-compose.yml` but never read by the codebase. Sessions use
  opaque 256-bit random IDs.
- **`uploads` volume mount** from docker-compose — no code referenced it.

### Fixed
- Test cleanup in `qr.test.ts` was violating the `scan_logs → qr_codes`
  foreign key. Full suite was failing in `beforeEach`; now 30/30 green.
- Dockerfile didn't copy migration SQL into the runtime image, so a
  fresh container would crash on first request with `ENOENT` on the
  migrations directory.
- Tailwind directives were emitted to the browser unprocessed because
  there was no `postcss.config.js`. The entire UI rendered unstyled.
- HttpError thrown from the QR endpoint's try block was being swallowed
  and re-thrown with a generic `"Error: 400"` message.

### Security
- URL scheme allow-list closes the obvious `javascript:` / `file:` /
  `data:` QR-payload vector.
- Bulk import body cap (512 KB) + per-user quota close the trivial
  anonymous DoS / disk-exhaustion vector.
- Cookie `Secure` flag now correctly applied behind a TLS-terminating
  proxy when `PROTOCOL_HEADER=x-forwarded-proto` is set.

## [1.0.0] — unreleased

Internal pre-release. Never tagged or pushed publicly.
