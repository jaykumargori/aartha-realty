# AARTHA Realty • Realty Edition

AARTHA Realty is a real-estate edition of the AARTHA business platform. It keeps the same concept, UI, local mode, cloud mode and signed desktop update system as AARTHA Mill and AARTHA Business Suite, while exposing a real-estate domain model: projects, units, sales leads, customers, bookings, collections, agreements and registration, construction milestones, material procurement and site stock.

All common platform behaviour lives once in `packages/aartha-core` (`aartha-core`). Realty only supplies `src/edition.js` and the real-estate domain model in `src/model.js`.

## Run locally

Run from this folder with Node 22.22+ and the included local browser bundle.

- `npm run preview` starts a disposable Realty sample on http://127.0.0.1:4176. Sign in with `realty` / `sample-realty-1`. Restarting clears the sample. Use fictional data only. The preview is in memory and does not touch any company database on disk.
- `npm start` starts a separate localhost installation on port 4176 with `realty.sqlite` in the current directory. Open it, create your company workspace directly with a company name and administrator username/password, and sign in with those credentials on later visits — the same direct first-run setup and login flow as AARTHA Business Suite. No setup code or cloud credentials are required. Keep `realty.sqlite` private: it includes personnel and business data in plaintext.
- `npm test` runs the full in-memory Realty workflow and access checks: direct workspace setup/login, masters, projects, units, leads, customers, bookings, payments and reversals, agreement/registration/handover, construction milestones, procurement, stock ledger, expenses, vehicles, maintenance, employees/payroll, permissions, analytics, backup/restore and legacy owner/company isolation.
- `npm run test:updates` checks signed update manifests, rollback/tamper rejection, recovery integrity, cancellation and installer handoff on macOS and Windows.
- `node --test tests/desktop-startup.test.cjs` (or `npm run test:desktop`) checks the Electron bridge, `realty.sqlite` workspace isolation and desktop asset paths.
- `npm run test:all` runs the workflow, signed-update and desktop-startup suites together.
- With the disposable preview running and Playwright installed, `npm run test:ui` checks every Realty screen, drawers, search, sorting, CSV export, reports, charts, settings and mobile layouts. Set `PLAYWRIGHT_CORE` to use an existing `playwright-core` installation.
- To rebuild `src/realty.js` and `src/realty.css`, install `local` dependencies with Bun and run `sh build-local.sh` from the project root. Set `ESBUILD` if esbuild is installed elsewhere.

Local mode stores company data in `realty.sqlite` on this computer and does not automatically synchronize to cloud. Cloud mode runs the same edition service on Cloudflare Workers with D1. Both use the `X-Realty` header and `realty` session cookie.

## Shared platform core (`packages/aartha-core`)

`packages/aartha-core` is intentionally edition-neutral. It contains:

- `src/service.js` — authentication, PBKDF2 password hashing, sessions, direct first-run workspace setup (`directSetup: true`), optional owner/company onboarding, company admin/staff roles, per-module rights validation, company isolation, backup/restore validation and versioned writes. `createService(edition)` returns the shared `handle` function.
- `src/domain.js` — shared rounding, validation, numbering, date and period helpers.
- `src/release.js` — release metadata loader.
- `src/transport.js` — desktop-bridge or HTTP transport using the edition's bridge key and header.
- `src/ui/Shell.jsx`, `Settings.jsx`, `brand.js` — shared auth screen, workspace shell, navigation/search, register table, drawer and settings (local storage, backup/restore, signed updates, release history).
- `src/ui/styles/style.css`, `suite.css`, `drawer.css` — shared visual system.
- `local/server.mjs` — shared localhost/preview HTTP server with `node:sqlite`.
- `local/desktop.cjs` — shared Electron workspace bridge and `node:sqlite` storage.
- `src/desktop/main.cjs`, `preload.cjs`, `updates.cjs` — shared Electron shell, IPC security, update verification and recovery workflow.

Every edition provides an `edition.js` object (key, names, cookie/header, backup schema/file, DB file, bridge key, bundle paths, modules, `navGroups`, `pageInfo`, `periodPages`, `init`, `normalize`, `apply`, `read`, `summary`, and optionally `directSetup`). Realty's edition config lives in `src/edition.js` and enables `directSetup: true` so first-run setup creates the first company and its administrator directly, with normal username/password login afterwards. Editions without it (such as Mill-style platform onboarding) keep the owner setup-code flow.

### Reusing the core in AARTHA Mill and AARTHA Business Suite

The goal is one tested platform core rather than duplicated copies per product:

1. Copy `packages/aartha-core` into an edition repository (or consume it as a local workspace package once repositories are merged into a monorepo). Keep edition-specific vocabulary, collections, validation and UI screens out of the core.
2. Replace edition-specific imports in the existing app with `createService(edition)`, `createTransport(...)`, `Workspace`/`Register`/`Drawer`/`Settings` from the core, and the shared `local/` + `src/desktop/` runtime.
3. Keep the edition's existing `model.js` as the domain module and wrap it in an `edition.js` config. Realty's `src/edition.js` is the reference implementation.
4. Map old storage names to the config (`dbFile`, `cookieName`, `headerName`, `backupSchema`, `backupFile`, `bridgeKey`, bundle filenames) so existing company data and backups remain readable. The shared restore validates `backupSchema` and company id; migrate existing local backups explicitly rather than loosening that check.
5. Do not fork `service.js`, `updates.cjs`, `main.cjs`, `local/server.mjs`, `Settings.jsx` or the shared styles. If a platform fix is needed, change `packages/aartha-core` in the source repository and copy/release it to each edition; the same core tests and update tests then cover every variant.

## Realty workflow

1. Add masters in Setup: suppliers, expense categories, vehicles, materials (with stock units), unit types and lead sources, plus the business profile (GSTIN, state, address, RERA, invoice prefix and contact details).
2. Create projects (residential, commercial, plotted or mixed use) and add units with tower/floor, type, carpet and built-up areas, rate per sqft, facing and parking. Base price is built-up area (or carpet area when built-up is empty) × rate per sqft. Units can be blocked for a buyer, then unblocked, booked, marked sold after registration and finally handed over. Units on registered sales are locked.
3. Capture leads with source, project interest, unit preference, budget range, stage, owner and next follow-up. Log follow-ups, mark lost with a reason or convert to a customer (same phone reuses the existing customer). Lost leads cannot be converted.
4. Maintain customer profiles with phone, email, PAN and Aadhaar validation. Create bookings against available or blocked units with agreement value, payment plan, sales agent, brokerage, next due date/amount and notes. Track agreement signing, registration (registry number/date, registration cost) and handover in sequence.
5. Record collections against open bookings by bank transfer, NEFT, RTGS, UPI, cheque, cash or card; overpayment and receipts before the booking date are rejected. A receipt can be reversed with a reason and the booking balance is recalculated. Receipts on cancelled bookings stay in the register for audit but the booking balance becomes zero.
6. Plan construction milestones by project, category, planned dates, status, progress and cost. Progress and cost update directly; completion sets progress to 100% and records the actual end date. Project progress is cost-weighted across milestones.
7. Raise purchase orders for materials, receive in full or in parts (extra delivery cost is allocated to the receipt), update weighted-average stock cost and the stock ledger, pay suppliers in part or full, and record site issues, write-offs or stock additions with a reason.
8. Track expenses (fixed, EMI and extra) with categories, recurring-through months, vouchers and paid/unpaid status; fleet expenses by vehicle (fuel with litres/distance/km per litre, service, toll, insurance and more); maintenance jobs (service, breakdown, repair, inspection) through completion; employees and monthly salary payments with exits/reactivation and restricted bank details.
9. Staff access is granted per module. Write includes read. Business profile and payroll bank details are restricted to administrators. The first-run form creates the company and administrator directly; administrators add staff logins under Users. Editions that disable `directSetup` keep platform-owner onboarding and the manual offline workspace directory.
10. Reports show sales and collections summary, net cash flow, project performance, project site progress, collections by mode, lead funnel, monthly bookings vs collections, expense categories, stock value and registration cost for the selected period, with CSV export and print. Dashboard shows collections, bookings value, outstanding, unit availability, site progress, follow-ups, sales funnel, project portfolio, unit availability and recent collections.

## Cloud deployment

The `cloud` folder contains TanStack Start, Cloudflare Workers and Drizzle D1 configuration. `src` and `packages` at the project root are authoritative; `cloud/src` and `cloud/packages` are generated by `cloud/build.sh` and ignored by Git. Install cloud dependencies with Bun, run `sh build.sh` (from `cloud`, or `sh cloud/build.sh` from the root) to refresh those copies and build, apply `schema.sql` to a dedicated D1 database, and replace the placeholder `database_id` in `wrangler.jsonc`. Realty uses direct first-run setup in cloud mode too, so complete the first workspace setup immediately after deployment; `SETUP_KEY` only applies to editions that keep owner setup-code onboarding. No live account or database is supplied. Run `node cloud/check.mjs` for the bundled server check with a SQLite D1 test double. Never publish the local preview or its database.

The cloud store is one versioned JSON snapshot per installation, including sessions. Concurrent changes can require a refresh. This limits scale and is unsuitable for unbacked-up production data: separate tenant tables and sessions, harden authentication, protect payroll data and validate backups before real client use. There is no automatic cloud replication or migration of an existing AARTHA Mill/Business Suite company into Realty.

## Desktop releases and software updates

- `npm run desktop` opens the Electron development shell. `npm run build:mac` creates an ad-hoc-signed macOS DMG (`AARTHA-Realty-<version>-arm64.dmg`); `npm run build:windows` creates the Windows NSIS installer. `node tests/verify.cjs` verifies embedded app and updater sources.
- Main-branch CI runs `.github/workflows/check.yml`. It runs release stamping, tests, builds desktop installers, signs `update.json` with the `AARTHA_REALTY_UPDATE_KEY` secret, and publishes a private release named `realty-main-<commit>`.
- `REALTY_RELEASE_BASELINE` (repository variable) pins the initial release commit; when unset the root commit is used. Release versions follow semver from the initial `1.0.0` release (`feat:` → minor, `fix:` → patch, breaking → major).
- The updater reads signed manifests and installers from `jaykumargori/aartha-realty-releases` (public downloads). `AARTHA_RELEASES_TOKEN` grants the CI job access to publish there. The public verification key is `platforms/desktop/update-public.pub`; the matching EC P-256 private key is kept outside the repository and must never be committed.
- Settings → Software updates downloads and verifies the signed manifest and installer SHA-256, creates a verified recovery copy of `realty.sqlite`, records a recovery marker, opens the installer and quits. Startup refuses to open records if either the workspace or recovery copy changed.
- Windows installers remain unsigned; macOS builds are ad-hoc signed rather than notarized, so the OS may still warn on first launch.
