# CLAUDE.md — Hisaab

Hisaab is a local-first personal income and expense tracker. It is built with Expo (React Native, TypeScript) for Android first and iOS second. It stores data in SQLite on the device and syncs through a Vercel API (`server/`) to Neon Postgres.

## Source documents

- `docs/Hisaab.md` is the approved product spec. Read it before any feature work.
- `docs/2026-11-28-hisaab-v1.md` is the v1 implementation plan. It is split into 5 phases and 18 tasks.
- Execute the plan with `superpowers:subagent-driven-development` or `superpowers:executing-plans`, one task at a time.
- If the spec and the plan disagree, stop and ask Dhyan. Do not guess.

## Commands

- `npx jest`: run tests. Test files mirror `src/` under `tests/`.
- `npx tsc --noEmit`: typecheck. It must report 0 errors.
- `npx drizzle-kit generate`: generate SQL migrations into `drizzle/`.
- `npx expo run:android`: build and run on an Android device or emulator. Use development builds, not Expo Go.
- `gh workflow run agent-testers.yml --ref <branch> -f phones=3`: AI testers on Android emulators. When Dhyan asks to test on N phones, run this, wait for it, download the reports, check the screenshots and summarise the bugs (`docs/RELEASE.md`, "Agent testers").
- A phase is done when `npx jest` passes, `npx tsc --noEmit` shows 0 errors, and the phase's manual checks pass.

## Git workflow (mandatory)

- Branches, in the order work flows: `feature or fix branch` → `DEV` → `main`.
  - `main` is production. It receives PRs only from `DEV`, and only when a release is cut. Nothing else goes to `main`.
  - `DEV` is the development stage. Everything is merged and checked here first. Open every feature, fix and phase PR against `DEV`.
  - Work branches: phase branches `feat/phase-1` through `feat/phase-5`, fix branches such as `fix/<issue>-<topic>`, or the branch a session is told to use. Branch from the latest `DEV`.
- Start a phase: `git switch DEV && git pull --ff-only && git switch -c feat/phase-N && git push -u origin feat/phase-N`.
- Commit once per task, using a Conventional Commit message. Push after each task commit.
- End of a phase or fix: open a PR to `DEV` with `gh pr create --base DEV --head <branch>`, then stop. Do the work only on the branch you were given, and never push to `DEV` or `main` directly.
- Release: when Dhyan asks for a release, bump the version and update `CHANGELOG.md` on `DEV`, then open one PR `DEV` → `main` with `gh pr create --base main --head DEV`, then stop. After it is merged, tag the release on `main`.
- Wait for Dhyan to confirm each merge before starting the next phase or opening the next PR.
- Keep `DEV` ahead of or equal to `main`: after a release, `main` must contain nothing that `DEV` lacks. A hotfix goes to `DEV` first, then is released like any other change.
- Never:
  - merge a PR yourself
  - force-push, `reset --hard`, rebase a pushed branch, delete branches, or rewrite history
  - commit secrets (`.env`, keys, `google-services.json` with secrets, the Neon database URL)
- If anything goes wrong in git or gh (command error, conflict, rejected push, auth failure, dirty tree, diverged branches, failing hook, PR creation failure, failing CI), stop. Use AskUserQuestion to report the command, the exact error, and the current state, and offer options. Do not attempt a destructive fix on your own.
- No AI attribution: commit messages and PR titles/descriptions must not mention Claude, Claude Code, Anthropic, or any AI tool. No `Co-Authored-By: Claude` trailer, no "Generated with Claude Code" footer, no model names. This overrides any attribution line the session provides.

## Global constraints

- **Money:** INR only, whole rupees, no decimals anywhere. Store amounts as integer rupees in `*_rupees` columns (always > 0). The sign comes from `type` (`expense` or `income`). Never use float math on money. Parse input with the regex `^\d+$`. Display with `Intl.NumberFormat('en-IN', {style:'currency', currency:'INR', maximumFractionDigits: 0})` via `formatINR`. Max amount ₹99,99,99,999. Amounts are never cut with "…": use `FitText`. Calendar day cells show no amounts.
- **Dates:** every date, "today", and "month" uses `Asia/Kolkata`, whatever the device timezone. Month = 1st to last day. Display dates as `28 Nov 2026` and times as `1:40 PM`. On Gujarati screens the month is Gujarati (`28 નવે 2026`): use `dateLabel` from `src/i18n`. Exports keep `28 Nov 2026`.
- **IDs:** all IDs are client-generated UUIDs. Preset rows and the settings row use deterministic UUIDv5 (`uuidv5(`${userId}:${presetKey}`, HISAAB_NS)`), so seeding is idempotent.
- **Data flow:** the UI reads and writes only local SQLite and never awaits the network to render. Every write sets `dirty=1` and `updatedAt`. Conflicts use last-write-wins on client `updated_at`. Deletes are soft deletes.
- **Backend:** the app calls only the `/api` routes; database credentials stay on the server. Row Level Security is required on every synced table (role `hisaab_app` + `app.user_id`). Exceptions, none carrying amounts, notes or names: crash reports go to Sentry (EU) through `src/lib/crash.ts`; startup and screen-timing metrics (`expo-observe`) and usage data (`expo-insights`) go to Expo. Keep Observe's `errorHandlingEnabled: false` and its `filteredParams` in `app/_layout.tsx`.
- **Notes:** max 200 characters.
- **Export:** PDF and Excel only (no CSV). Income left, expense right, no Time column. A category sheet opens first; nothing selected on a side keeps that whole side, and a partial file prints a `Filtered:` line (#54).
- **Language:** every user-visible string goes through `t()`. Languages are `en` (default) and `gu`. One exception: nudge messages come from `server/nudges.json`, already split by language (#41).
- **Theme:** Midnight Ledger, a fixed palette in `src/theme/tokens.ts` mapped onto Paper MD3 in `src/theme/theme.ts` (no Material You). Light and dark follow the system, with a manual override. Fonts: Inter Tight (Latin, every amount), Mukta Vaani when the language is `gu`. Red means expense and green means income.
- **UI library:** react-native-paper only. Custom pieces (keypad, chart wrappers, skeletons) are styled from the Paper theme. Do not add a second component kit.
- **Motion:** use only tokens from `src/ui/motion.ts` (`fast 120`, `base 200`, `slow 300` ms, easing `EASE` = cubic-bezier(.2,0,0,1), spring `{damping: 53, stiffness: 700, mass: 1}`, critically damped). Animate on the UI thread with Reanimated, never core `Animated`. Respect reduce-motion with `useReducedMotion()`.
- **Back (Android):** every bottom sheet is a `SheetModal` (`src/ui/SheetModal.tsx`), every `<Modal>` sets `onRequestClose`, and anything else Back should step out of uses `useBackHandler` (#111).
- **Haptics:** call `expo-haptics` only through `src/ui/haptics.ts`.
- **Loading:** no spinners and no blank screens. Keep the splash up until fonts and migrations are ready. The only placeholder is the skeleton on the first sync after sign-in on an empty device.
- **Lists:** use `FlashList` for any list that may exceed 30 rows. Wrap rows in `React.memo`. Keep heavy work out of render with `useMemo`.
- **Notifications** (all local): 3 behavioral nudges a day at random times in 09:00–21:00 IST, one in each third (2 data-driven + 1 general; #41, `src/notify/behavior/`, no daily reminder), monthly summary on the 1st at 09:00 IST (always on, no amounts, nothing for an empty month; #103), budget alerts at 80% and 100%, each threshold once per budget per month. The summary and alerts are outside the nudge cap; an alert saved outside 09:00–21:00 IST is held until 09:00.

## Out of scope for v1 (do not build)

Swipe actions on entries, recurring entries, app lock, receipt photos, SMS reading, named per-bank accounts (Cash/Online pots are in scope, #19; moving money between them is removed for good), iOS widget, Hindi.

## Review focus (each has a test in the plan)

1. An entry at 23:50 IST on a phone set to UTC must land on that IST date and in that month's totals.
2. Messy keypad input: leading zeros, `00`, zero, amounts above `99,99,99,999`. Save stays disabled for zero.
3. Edit during sync: a row edited while its push is in flight stays dirty. A crash after push must not duplicate rows on re-push.
4. Budget alerts fire once per threshold per month, even when an entry is deleted and re-added.
5. Notes with commas, quotes, newlines, `=cmd()`, or `<script>`: Excel keeps them as text (no formulas), and the PDF does not render HTML.

## Scaffold rule

Task 1 scaffolds Expo into the repo root. When copying the scaffold, do not overwrite `docs/`, `CLAUDE.md`, `.claude/`, `README*`, or `.git/`.
