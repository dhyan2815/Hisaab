# Changelog

All notable changes to Hisaab are recorded here. Versions follow [Semantic Versioning](https://semver.org/).
The app version lives in `package.json` and `app.json` (`expo.version`); Android build numbers are managed by EAS.

## [Unreleased]

### Added
- Cash and online pots (#19), nudges (#41) and the sign-out backup guard.

### Changed
- Offline sign-out is blocked only when entries are not yet backed up; the message gives the count.
- Category picker uses FlashList.

### Removed
- Move money (moving cash between pots) and its transfers table. The cloud table is dropped by `server/migrations/006_drop_transfers.sql`.
- Reports trend and month-vs-month, and the Home 14-day sparkline.
- The daily reminder (replaced by the nudges), CSV export, and saved favorites templates.

## [1.0.0] - 2026-11-28

First release of Hisaab: a local-first personal income and expense tracker for Android (iOS-ready).

### Added
- **Entries**: log expenses and income in seconds with an amount keypad, categories, payment modes, notes (max 200 characters), and date/time. Amounts are stored in integer paise (INR) and every date uses IST. Edit any entry; delete with a 5-second Undo; save favorites; repeat the last entry.
- **Home**: today's and this month's totals, optional running balance from an opening amount, recent entries.
- **Calendar**: monthly grid with daily totals and a day detail view.
- **Reports**: spending by category (donut), daily / 6-month / 12-month trend, this month vs last month.
- **Search & filters**: search notes, filter by date range, type, category, payment mode, and amount.
- **Categories & payment modes**: Indian presets; add, rename, recolour, reorder, or hide your own.
- **Budgets**: an overall monthly limit and per-category limits, with alerts at 80% and 100% (once per threshold per month).
- **Notifications**: daily reminder (default 21:30 IST) and a monthly summary on the 1st at 09:00 IST.
- **Cloud backup**: offline-first sync to a Vercel API + Neon Postgres with Row Level Security, using a device identity (no sign-in yet). "Delete all my data" wipes the cloud and the device.
- **Export**: CSV, Excel (.xlsx), and PDF for any date range, shared through the system share sheet. Files are protected against formula and HTML injection, and labelled in the app language.
- **Android widget**: today's and this month's spend, with a "+ Add" button that opens the add sheet.
- **Languages**: English and Gujarati (ગુજરાતી).
- **Theme**: light/dark that follows the system or a manual choice, with Material You colours on Android 12+.

### Known limitations
- Backup belongs to one install: reinstalling creates a new identity, and the old backup can't be reached until a real sign-in is added.
- No iOS widget; iOS device builds need the Apple Developer Program.
- When the app is closed, the widget refreshes every 30 minutes; its labels show which day the amounts are for.

[1.0.0]: https://github.com/dhyan2815/Hisaab/releases/tag/v1.0.0
