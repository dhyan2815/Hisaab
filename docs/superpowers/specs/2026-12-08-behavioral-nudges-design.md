# Behavioral nudges (#41): design

Branch: `feat/issue-41-behavioral-nudges`. One branch and one PR, covering the engine and background refresh.

Where this differs from issue #41 or its comments, this document wins.

## Why

Fixed reminders are easy to ignore. Hisaab should send short Swiggy/Zomato-style messages that react to what the user did or did not log.

## Decisions (Dhyan, 2026-12-08)

- Remove the daily reminder and its Settings controls. Nudges are always on.
- 3 nudges a day at random times, one in each equal block of 09:00–21:00 IST (updated from 4 / 09:00–22:00): slots 1 and 2 are data-driven, slot 3 is general.
- Messages live in a JSON file: 5 categories, 30 lines each, in `en` and `gu`. The user's language picks the set.
- Categories: `noLog`, `overspend`, `lowBalance`, `milestone`, `general`.
- Lines are used one by one within each category.
- Messages may show amounts. This replaces the 2026-12-06 "no amounts" decision.
- Only the existing Vercel and Neon backend. No Firebase, APNs or other service.
- Thresholds: low balance fallback ₹500, overspend floor ₹500.
- Background refresh is in scope.

## Approaches

| Approach | Trade-off | Result |
|---|---|---|
| API serves the messages, phone schedules local notifications | No new setup; text is set when scheduled | **Chosen** |
| Server push | Needs FCM and APNs setup, and a scheduler more frequent than Vercel Hobby cron (once a day) | Rejected: needs other services |
| Messages bundled in the app only | Simplest, but new lines need an app release | Rejected: backend should supply them |

## Design

### Server

- `server/nudges.json`: `{ "version": 1, "en": { "<category>": [30 lines] }, "gu": { ... } }`.
- `server/api/nudges.ts`: public `GET` returning the file. No user data, no database table, no migration on Neon.
- Placeholders: `{{amount}}` (formatted with `formatINR`) and `{{days}}`.

This is an exception to "every string goes through `t()`": nudge text comes from the server file, already split by language.

### App (`src/notify/behavior/`)

- `catalog.ts`: fetch the file when online, validate its shape, cache it on the device. Offline uses the cache. With no cache yet, nothing is scheduled.
- `rules.ts`: pure functions from a data snapshot to the categories that apply.
- `engine.ts`: `run(db, userId, now, scheduler, catalog)`. Plans the next 7 days × 4 slots and schedules them through the existing `Scheduler`.
- Local table `nudge_log` (not synced): slot id, IST date, slot number, category, line index, fire time. Slot times are stored so a re-run does not move them.

Runs on app start, app foreground, after an entry write, on language change, and from the background task. Runs are serialized so two triggers cannot create duplicates.

### Rules

| Category | Applies when | Amount shown |
|---|---|---|
| `lowBalance` | Balance tracking is on and balance ÷ 14-day average daily expense ≤ 3. Under 7 days of history: balance < ₹500 | Balance |
| `overspend` | Today's expense ≥ 2 × 14-day daily average and ≥ ₹500 | Today's expense |
| `noLog` | No expense dated today (IST) | None |
| `milestone` | Logging streak reaches 3, 7, 14 or 30 days; a week ends under budget; a month closes with savings | Savings, or streak days |
| `general` | Always | None |

### Filling the 4 slots

1. Categories that apply take one slot each, in this order: `lowBalance`, `overspend`, `noLog`, `milestone`.
2. Remaining slots are `general`.
3. Cooldowns: `lowBalance` 2 days, `overspend` 1 day, each milestone once, `noLog` once a day.
4. Only slots still in the future are rewritten. A fired slot never fires again, including after delete and re-add.
5. Days 2–7 use only `noLog` (one slot) and `general`, because the other categories depend on data that does not exist yet.
6. Saving an expense today turns a pending `noLog` slot into another category.

### Removals

- `src/notify/reminder.ts`, its test cases, and the pending `daily-reminder` notification (cancelled once on upgrade).
- The reminder switch and time picker in Settings.
- The reminder-time step in onboarding.
- Unused `reminder` i18n keys.
- `reminderEnabled` and `reminderTime` columns **stay**, unused, so sync with older app versions keeps working.

### Background refresh

`expo-background-task` and `expo-task-manager` call the same engine. It is best-effort: the app must work without it. It needs a new development build.

### Unchanged

Budget alerts and the monthly summary. They do not count toward the 4.

### Docs

Update `docs/Hisaab.md` (notifications, onboarding, settings), the notification lines in `CLAUDE.md`, and `README.md`.

## Goals, non-goals, anti-goals

- **Goal:** 3 varied, relevant messages a day in the user's language.
- **Non-goals:** server push, per-category toggles, LLM-written text, expense-category messages.
- **Anti-goals:** duplicate notifications, "nothing logged" after the user logged, shaming the user.

## Known limits

- A queued message can be out of date until the next app open or background run.
- After 7 days without the app running at all, nudges stop.
- Amounts are visible on the lock screen.
- The only off switch is the phone's notification settings.

## Testing

- `npx jest`: rules (including 23:50 IST on a UTC phone, short history, deleted entries), slot planning, line rotation, cooldowns, re-run without duplicates, JSON has 30 lines per category per language with valid placeholders.
- `npx tsc --noEmit`: 0 errors.
- Dhyan: check on physical Android and iOS devices, and review the Gujarati lines.
