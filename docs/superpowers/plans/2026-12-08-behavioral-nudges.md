# Behavioral Nudges (#41) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans, inline, one task at a time. No subagents.

**Goal:** Send 4 data-based notifications a day, with text served by the Vercel API, and remove the daily reminder.

**Architecture:** `GET /api/nudges` serves a static JSON file. The app caches it in SQLite, and an idempotent engine plans 7 days × 4 local notifications. The engine re-runs on start, foreground, entry write and a background task.

**Tech Stack:** Expo SDK 58, expo-notifications, expo-background-task, expo-task-manager, Drizzle/SQLite, Vercel functions, Jest.

**Spec:** `docs/superpowers/specs/2026-12-08-behavioral-nudges-design.md`

## Global Constraints

- Branch `feat/issue-41-behavioral-nudges`. One Conventional Commit per task, then push. No AI attribution anywhere.
- Money is integer rupees; no float math (compare by cross-multiplying). Display with `formatINR`.
- All dates are IST via `src/lib/dates.ts`. `now` and `random` are injected.
- 4 slots a day within 09:00–22:00 IST; 7 days ahead.
- Categories: `lowBalance`, `overspend`, `noLog`, `milestone`, `general`; 30 lines each in `en` and `gu`.
- Floors: low balance ₹500, overspend ₹500.
- Budget alerts and monthly summary do not change. `reminderEnabled` and `reminderTime` columns stay.
- No Neon migration. No push service.
- Each task ends with `npx jest` passing and `npx tsc --noEmit` at 0 errors.

## Review Focus

1. Entry at 23:50 IST on a UTC phone counts for that IST day (Task 3).
2. Running the engine twice, or two runs at once, leaves exactly one notification per slot (Task 4).
3. A broken, partial or HTML API response keeps the old cache (Task 2).
4. Sign-out or Delete all data leaves no pending nudge with the old user's amounts (Tasks 2, 4).
5. Zero or negative balance never prints an amount (Task 3).

---

### Task 1: Message file and API

**Files:** Create `server/nudges.json`, `server/api/nudges.ts`, `tests/server/nudges.test.ts`. Modify `server/tsconfig.json` (`resolveJsonModule: true`).

**Produces:** `GET /api/nudges` → `{ version: 1, en: Record<Category, string[]>, gu: Record<Category, string[]> }`.

- [ ] Write the failing test. For both languages and all 5 categories:
  - exactly 30 unique, non-empty lines, each ≤ 120 characters
  - placeholders: none in `noLog` and `general`; only `{{amount}}` in `overspend` and `lowBalance`; `{{amount}}` or `{{days}}` (never both) in `milestone`
  - `overspend` and `lowBalance` have ≥ 10 lines without a placeholder
  - `milestone` has 10 plain, 10 `{{days}}`, 10 `{{amount}}` lines
- [ ] Run `npx jest tests/server/nudges.test.ts`; expect FAIL (file missing).
- [ ] Write the 300 lines. Style: Swiggy/Zomato, light Hinglish in `en`, natural Gujarati in `gu`; no shaming, no category names, softer tone for `lowBalance`. Start from the samples in issue #41.
- [ ] Add the public handler: `export function GET()` returning `json(catalog)` from `server/lib/http.js`, with `import catalog from '../nudges.json' with { type: 'json' }`. `http.js` creates the Neon client on import; this is fine on Vercel where `DATABASE_URL` is set.
- [ ] Run the test (PASS) and `npx tsc --noEmit -p server` (0 errors).
- [ ] Commit `feat: serve nudge messages from the API (#41)`.

### Task 2: Local tables and catalog cache

**Files:** Modify `src/db/schema.ts`, `src/auth/accountActions.ts` (`wipeLocal` also clears both tables). Create `src/notify/behavior/catalog.ts`, `tests/notify/nudgeCatalog.test.ts`. Generate `drizzle/0009_*`.

**Produces:**
- `nudgeLog`: `id` text PK (`<istDate>:<slot>`), `istDate`, `slot` int 0–3, `fireAt` ISO text, `category`, `lineIndex` int, `key` text null
- `nudgeCache`: `id` int PK (always 1), `body` text
- `type Category`, `type Catalog`
- `parseCatalog(raw: unknown): Catalog | null`
- `readCatalog(db: AppDb): Catalog | null`
- `refreshCatalog(db: AppDb, apiUrl: string, fetchImpl = fetch): Promise<void>` (never throws)

- [ ] Write failing tests: valid response is cached and read back; network error, non-200, HTML body, missing language and empty category each keep the previous cache; `wipeLocal` leaves both tables empty.
- [ ] Run them; expect FAIL.
- [ ] Add the tables (no `syncCols`), run `npx drizzle-kit generate`, implement.
- [ ] Run them; expect PASS.
- [ ] Commit `feat: cache nudge messages on device (#41)`.

### Task 3: Rules

**Files:** Create `src/notify/behavior/rules.ts`, `tests/notify/nudgeRules.test.ts`.

**Produces:**
- `type Candidate = { category: Exclude<Category, 'general'>; values: { amount?: string; days?: number }; key?: string }`
- `evaluate(db: AppDb, userId: string, now: Date): Candidate[]`, ordered `lowBalance`, `overspend`, `noLog`, `milestone`

**Definitions** (soft-deleted rows never count):
- History `n` = days from the first entry date to yesterday, capped at 14. `spent` = expense total over those days.
- `lowBalance`: `balanceAt(settings, modes, entries, 'all', today)` is not null, and either `balance * n <= 3 * spent`, or (`n < 7` or `spent === 0`) and `balance < 500`. `amount` only when balance > 0.
- `overspend`: `todaySpend >= 500 && spent > 0 && todaySpend * n >= 2 * spent`. `amount` = today's expense.
- `noLog`: no expense with `occurredDate === today`.
- `milestone`, first match wins:
  - month: today is the 1st and last month's income − expense > 0; `amount`; key `month:YYYY-MM`
  - week: today is Monday, an overall budget exists, last Mon–Sun had expense, and `weekSpend * daysInMonth(sunday) <= limit * 7`; key `week:<monday>`
  - streak: consecutive days with any entry, ending today, equals 3, 7, 14 or 30; `days`; key `streak:<n>:<startDate>`

- [ ] Write failing tests, one per rule plus its boundary: 23:50 IST entry on UTC counts today; history under 7 days uses ₹500; balance tracking off gives no `lowBalance`; balance ≤ 0 has no `amount`; ₹499 never overspends; deleted entry restores `noLog`; each milestone type and its key.
- [ ] Run; expect FAIL. Implement. Run; expect PASS.
- [ ] Commit `feat: add nudge rules (#41)`.

### Task 4: Engine

**Files:** Create `src/notify/behavior/engine.ts`, `tests/notify/nudgeEngine.test.ts`.

**Consumes:** `readCatalog`, `nudgeLog`, `evaluate`, `Scheduler`.

**Produces:** `runNudges(db: AppDb, userId: string, now: Date, scheduler: Scheduler, random = Math.random): Promise<void>`

**Behavior:**
- Calls are serialized through one module-level promise chain.
- Always cancels `daily-reminder`.
- Not onboarded: cancel `nudge:<date>:<0-3>` for today and the next 6 days, delete log rows, stop. No catalog: stop.
- Slot time: `09:00 + slot*195 + 15 + floor(random()*165)` minutes IST. A stored `fireAt` is reused.
- Rows with `fireAt <= now` are history and never change. Future slots are reassigned every run.
- Today: drop candidates already fired today, `lowBalance` fired yesterday, and milestone keys already fired. Remaining candidates take the earliest free slots in order, except `noLog`, which takes the last free slot. The rest are `general`.
- Days 2–7: last slot `noLog`, others `general`.
- Line choice: per category, continue after the last fired `lineIndex` (then in time order across pending slots), wrapping at 30, skipping lines whose placeholder has no value.
- Language from settings. Title `Hisaab`. Notification id `nudge:<istDate>:<slot>`.
- Delete rows older than 60 days.

- [ ] Write failing tests with a fake `Scheduler` and fixed `random`:
  - first run at 08:00 schedules 28 notifications, all inside 09:00–22:00, ≥ 30 minutes apart per day
  - second run, and two concurrent runs, keep the same times and 28 unique ids
  - nothing is scheduled in the past
  - saving an expense removes today's pending `noLog` text
  - fired category does not repeat that day after delete and re-add; `lowBalance` skips the next day
  - consecutive slots of one category use consecutive lines
  - language change rewrites pending text
  - not onboarded cancels all 28 ids and schedules nothing
  - no unreplaced `{{` in any body
- [ ] Run; expect FAIL. Implement. Run; expect PASS.
- [ ] Commit `feat: schedule daily nudges (#41)`.

### Task 5: Wire up and remove the daily reminder

**Files:** Modify `app/_layout.tsx`, `app/(tabs)/settings.tsx`, `app/onboarding.tsx`, `src/i18n/en.json`, `src/i18n/gu.json`, `tests/notify/monthlySummary.test.ts`, `tests/lib/onboarding.test.ts`. Delete `src/notify/reminder.ts`.

- [ ] `_layout.tsx`: register `runNudges` with `registerAfterWrite`; once onboarded, call `ensurePermission()`, then `refreshCatalog` (only if `EXPO_PUBLIC_API_URL` is set) and `runNudges`. Re-run on `language`, `istToday` and AppState `active`. Offline or failed fetch still runs the engine.
- [ ] Settings: remove the reminder switch and time row; keep monthly summary.
- [ ] Onboarding: remove the `reminder` step; the last `balance` actions call `finish()`. Its permission note goes too; the OS prompt appears after onboarding.
- [ ] Remove now-unused i18n keys in both files (`reminder.*`, `onboarding.reminder*`, `onboarding.preview`, `onboarding.changeTime`, `onboarding.permissionNote`, `settings.dailyReminder`, `settings.reminderTime`), checking each with Grep first.
- [ ] Delete the reminder test case and `reminder.ts`.
- [ ] Run `npx jest` and `npx tsc --noEmit`; expect all PASS, 0 errors.
- [ ] Commit `feat: replace the daily reminder with nudges (#41)`.

### Task 6: Background refresh

**Files:** Create `src/notify/behavior/task.ts`. Modify `index.ts`, `app.json`, `package.json`.

**Produces:** `NUDGE_TASK = 'hisaab-nudges'`, `registerNudgeTask(): Promise<void>`.

- [ ] `npx expo install expo-background-task expo-task-manager`; add the `expo-background-task` config plugin.
- [ ] `task.ts`: `TaskManager.defineTask` at module scope; import `react-native-get-random-values` first; open and migrate the db as `widgetTaskHandler.tsx` does; `loadIdentity(secureStore)`; `refreshCatalog`, then `runNudges` with `expoScheduler`; return `Success` or `Failed`.
- [ ] Register with `minimumInterval: 180` (minutes). Import the module in `index.ts` (skip on web); call `registerNudgeTask()` from `_layout.tsx` once onboarded.
- [ ] Run `npx jest`, `npx tsc --noEmit`, then `npx expo run:android`; expect a successful build. Report plainly if no device is available.
- [ ] Commit `feat: refresh nudges in the background (#41)`.

### Task 7: Docs and PR

**Files:** `docs/Hisaab.md` (lines 118, 171, 178, 349, 371 and the notifications section), `CLAUDE.md` (Notifications and Language constraints), `README.md`.

- [ ] Describe the 4 nudges, the server-text exception to `t()`, and the removed reminder.
- [ ] Run `npx jest` and `npx tsc --noEmit`.
- [ ] Commit `docs: describe behavioral nudges (#41)` and push, including the spec and this plan.
- [ ] `gh pr create --base main --head feat/issue-41-behavioral-nudges`, then stop.

**Manual checks for Dhyan:** deploy the API; on Android and iOS, open the app online, confirm nudges arrive in the chosen language, save an expense, and review the Gujarati lines.
