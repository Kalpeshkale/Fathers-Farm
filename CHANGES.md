# Father's Farm — Fixes + Light Design Polish (21 Dec 2026)

Functional fixes from the code inspection, plus a light design polish that
keeps the app simple for father: big Marathi-first text, big touch targets,
green + ivory theme, simple 3x3 grid. Pump and CCTV modules are **not** in
this build — they come next, as separate modules in this same app.

## ⚠️ Before using this build: run the SQL migration

1. Open your Supabase project → **SQL Editor**.
2. Paste the whole of `supabase/migration_v3.sql` → **Run**.
   It is idempotent (safe to run twice) and deletes no data.
3. Then use this fixed app code. (The crop-cycle form sends the new
   `sowing_date` / `area_acres` columns when filled, so the migration must
   run first. Also copy your `.env` values into the new folder — `.env` is
   deliberately not included in the zip, only `.env.example`.)

`migration_v3.sql` does:
- `crop_cycles`: adds `sowing_date`, `area_acres`.
- `wage_entries.worker_id` / `advances.worker_id`: nullable (matches the
  app sending NULL for a not-yet-synced worker; previously those syncs
  failed) and `ON DELETE SET NULL` so deleting a worker keeps wage history.
- Revokes the broad `anon` grants from `schema.sql`; `authenticated` keeps
  access, RLS unchanged. (Preset `farming_operations` rows are then
  readable only when signed in, which matches the app's login gate.)
- `workers.avatar_url` is intentionally **not** added — removed from app
  types and never sent.

## 1. Crop-cycle creation (was: impossible in-app)

- Context: `addCropCycle` / `updateCropCycle` / `deleteCropCycle`
  (`src/context/FarmContext.tsx`), same local + AsyncStorage + sync-queue
  pattern as every other entity. `CropCycle` type gained optional
  `sowing_date` and `area_acres`.
- UI: Crops screen now has a **पीक हंगाम (Crop Cycle) / पेरणी व निगा
  (Sowing & Care)** toggle. The cycle form has farm selector, crop pills
  (+ custom crop), season, year, sowing date, area, status, plus a list of
  existing cycles with Edit/Delete.
- Inputs, Cotton and Sell now show a **crop-cycle picker**
  (`CropCyclePicker` in `FormControls.tsx`) instead of silently using the
  first cycle or a hard-coded `'c1'`. With no cycle, they show a clear
  Marathi/English message with a "+ Create Crop Cycle" button and block
  saving. Stock shows the same guidance when empty.
- Sowing/care, Tractor (prep) and Harvest forms also got farm selectors
  (and worker selector on sowing) instead of silently using the first
  farm/worker or fake ids `'f1'`/`'w1'`.

## 2. Sync safety (was: pull overwrote unsynced local data)

- `pullFromSupabase` now **merges**: unsynced local creates are kept,
  unsynced local edits win over the server copy, offline deletes stay
  deleted, and a table that fails to pull keeps its local data.
- Per-table pull errors are collected into `syncErrors`, shown on the Sync
  screen, and included in the `syncNow()` result — no longer swallowed.
- Real **last-sync timestamp**: persisted (`ff_last_sync_v3`), updated only
  after a fully successful sync (queue drained + clean pull), shown on the
  Sync screen. The fake fixed "17 Dec 2024" is gone.
- Sync queue keeps only the latest action per record (edit replaces create,
  delete replaces upsert), successful pushes clear stale queued items, and
  `syncNow()` collapses duplicates from older queues.
- Upsert payloads are sanitised centrally (undefined dropped, server-only
  and legacy columns stripped, non-UUID foreign keys → NULL).

## 3. Edit / delete (was: add-only)

Context now has update + delete for **all 13 entities** (farms, crop
cycles, tractor owners, land prep, shops, inputs, workers, cotton, wages,
advances, brokers, crop sales, loans), all with local + AsyncStorage +
Supabase/queue handling. `deleteWageEntry` is now wired in the UI.

Wired in screens (delete always asks for confirmation, Marathi/English):
- **Edit + Delete:** Farms (list), Workers (modal form, now with phone +
  category), Crop Cycles, Inputs, Sell, Loans, Tractor/Prep, Harvest.
- **Delete only:** Cotton entries, Wage entries (Sunday Settlement),
  Advance entries (Workers screen). Tractor owners / shops / brokers have
  context-level update/delete but no list screen exists for them yet, so
  nothing to wire — noted as a limitation below.

## 4. Cleanup + validation

- Removed all dead `DEFAULT_*` sample data (names, phone numbers, Unsplash
  avatars) from `FarmContext.tsx`.
- Hard-coded season/place/year replaced with computed values
  (`src/constants/operations.ts`: `currentSeason`, `currentSeasonLabel`,
  `financialYearLabel` Apr–Mar): home subtitle, Reports and Stock year,
  rented-farm `lease_year` (from the agreement date, which is now actually
  used instead of replaced with today). Header and translation strings no
  longer hard-code a town/mandi; broker default mandi is empty.
- Fake default names removed (shop, broker, lender, tractor/machine owner
  must now be entered).
- Validation on touched forms: zero/empty quantity, rate, amount, area,
  quintals, acres, principal and daily rate are rejected with a
  Marathi/English message; paid/received/repaid cannot exceed the total;
  dates must be `YYYY-MM-DD`; required names checked.

## 5. Light design polish (simple for father)

- **Dashboard summary cards** (2x2, above the Sunday banner, which is
  kept): उत्पन्न / Income, एकूण खर्च / Total Expense, येणे बाकी / To
  Receive, देणे बाकी / To Pay — computed from existing context data with
  the same formulas as the Reports/Receivables screens, ₹ en-IN format,
  tap opens Reports/Receivables. Layout leaves room to add Pump/CCTV cards
  below the grid later.
- **Colour-coded 3x3 grid:** each module has its own tint/icon colour;
  tractor icon changed `car-outline` → `construct-outline`, farms →
  `map-outline`, inputs → `flask-outline`, labour → `people-outline`,
  harvest → `basket-outline`, sell → `storefront-outline`, loans →
  `wallet-outline`, reports → `stats-chart-outline` (all Ionicons, no new
  libraries).
- **Soft shadows + spacing:** shared `CARD_SHADOW` in theme applied to
  summary/dashboard/grid/banner cards and the main CTA; slightly larger
  card radius; bigger touch targets (pills ≥48, inputs 56, edit/delete
  ≥44, back/settings 44, CTA 62); large fonts and contrast unchanged.
- **Visible bottom navigation:** होम / Home, नोंद / Entry, अहवाल /
  Reports, सेटिंग्ज / Settings with big icons and Marathi labels.
  `reports.tsx` and `settings.tsx` moved into `src/app/(tabs)/` (imports
  updated; their routes `/reports` and `/settings` are unchanged because
  the `(tabs)` group adds no path segment). Module screens stay in the
  tabs layout hidden from the bar (`href: null`) and open from the grid
  exactly as before.
- Simple empty-state text added where touched lists can be empty (farms,
  workers, crop cycles, stock, dashboard first-run hint).

## Files changed

- `src/context/FarmContext.tsx` (rewritten: merge-sync, full CRUD, no
  sample data), `src/types/farm.ts`, `src/constants/operations.ts`,
  `src/constants/theme.ts`
- `src/components/FormControls.tsx` (picker, record actions, confirm
  delete, validation helper), `ScreenShell.tsx`, `AppHeader.tsx`
- Screens: `(tabs)/index`, `(tabs)/crops`, `(tabs)/farms`,
  `(tabs)/workers`, `(tabs)/inputs`, `(tabs)/prep`, `(tabs)/harvest`,
  `(tabs)/sync`, `(tabs)/_layout`, `cotton`, `sell`, `loans`, `stock`,
  `sunday-settlement`; `reports` + `settings` moved into `(tabs)/`
- `src/i18n/translations.ts`, new `supabase/migration_v3.sql`, this file.
- `package.json` / `package-lock.json` untouched. Original extracted
  source kept untouched as backup outside this folder.

## Verification

- `tsc --noEmit`: **pass**. `eslint src/`: **pass** (0 errors/warnings).
- Install note: plain `npm ci` fails on a **pre-existing** peer conflict
  in the lockfile (react 19.3.0 vs react-dom 19.3.1). Verification used
  `npm ci --legacy-peer-deps --ignore-scripts`; no dependency files were
  changed. Consider aligning react/react-dom versions later.
- Not verified: running on a device/emulator, real Supabase sync, and the
  migration against your live database (no external service was accessed).
  Please test on your phone after running the migration: create a crop
  cycle, add an input against it, edit/delete a farm and a worker, go
  offline, add an entry, reconnect and Sync — the entry must survive and
  the Sync screen must show the real last-sync time.
- `assets/` (icon/splash) was not present in the extracted source, so it
  is not in this zip; `app.json` still references it. Copy `assets/` from
  your original project folder before building. Same for your `.env`.

## Known limitations (not in this run)

- No list screens yet for tractor owners / shops / brokers (context
  update/delete exists, UI does not).
- Cotton, wage and advance entries are delete-only in the UI.
- Lists show the latest 20 entries (no pagination/search yet).
- Duplicate auth UI in `login.tsx` and `(tabs)/sync.tsx` left as-is.
- No tests; loan interest still uses the existing fixed-months estimate.

## Next step: Pump + CCTV modules (not implemented now)

1. Run `migration_v3.sql`, test this build on the phone (above), then
   start the module phase on this codebase.
2. Add Pump and CCTV as new modules in this same app: new Supabase tables
   for devices / pump commands / pump status with RLS (migration_v4),
   ESP32 polling Supabase or MQTT via the Mi A2 gateway, camera stream
   transcoded by the gateway to HLS/WebRTC (React Native cannot play raw
   RTSP), PTZ controls, alerts, and electrical safety logic (dry-run,
   phase failure, current limits, fail-safe off).
3. Still pending from before and gating the hardware side: camera choice
   (Tapo C520WS vs C510W) and a starter-box photo to confirm coil voltage,
   existing protection and neutral availability.
