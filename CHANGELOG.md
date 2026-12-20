# Changelog

All notable changes to Hisaab are recorded here. Versions follow [Semantic Versioning](https://semver.org/).
The app version lives in `package.json` and `app.json` (`expo.version`); Android build numbers are managed by EAS.

## [Unreleased]

## [1.2.0] - 2026-12-20

> **Backup note:** the cloud API stopped accepting the removed `transfers` table on 18 Dec 2026, so every earlier build (up to production build 11) fails its sync with HTTP 400 and cannot back up. Updating to 1.2.0 restores cloud backup; entries made in the meantime stay on the phone and upload on the first sync (#75).

### Added
- A Net card (In minus Out) beside In and Out on Home (#60).
- Add, rename and delete categories and payment modes from inside the entry sheet (#56, #65).
- Export asks for categories first, then offers Open or Share once the file is made (#56, #63).
- Smoother motion: pages glide between tabs, the tab pill animates, and switching light/dark cross-fades (#55, #58).
- A ledger app icon on Android without the indigo background (#57).
- Nudges are capped at three a day between 09:00 and 21:00 IST; a budget alert saved outside that window is held until 09:00 (#71).
- Sign-out works offline when every entry is already backed up; otherwise it names how many are not (#72).

### Changed
- Exports put income on the left and expense on the right in the Hisaab theme, with no Time column (#55).
- Status bar icons follow the app theme (#67).
- Packages aligned with Expo SDK 58 (#61); Node 24 is pinned via `.nvmrc` and `engines` (#74).
- Server: each user's pushes are serialized so the pull cursor never skips a row, and a null JSON body is a 400 instead of a 500 (#73).
- Database migrations have descriptive names.

### Fixed
- Export "this month" and "this year" now end at today (#62).
- The ₹ sign shows on Cash and Online In and Out amounts (#68, #70).
- The tab bar clears the 3-button navigation bar (#69, #70).
- Dialog titles and buttons stay visible when the keyboard is open (#53).
- Search results no longer start below a gap, and Reports passes the payment mode through to Search (#51).
- After a filter changes, the first frame shows the new rows; Calendar hides "Load more" when nothing older is left; the Gujarati hint has no decimals; the onboarding illustration label is translated (#73).

### Removed
- Move money (moving cash between pots) and its transfers table. The local table is dropped by `drizzle/0010_drop_transfers.sql` and the cloud table by `server/migrations/006_drop_transfers.sql`. Pots (Cash and Online) stay (#72).
- CSV export (Excel and PDF remain) and the Time column in exports (#55).
- Saved Favorites.

## [1.1.0] - 2026-12-09

### Added
- Midnight Ledger theme: a fixed palette with light and dark, Inter Tight for amounts, Mukta Vaani for Gujarati (#17).
- Optional Google sign-in with a profile step in onboarding; returning accounts skip onboarding (#18, #35).
- Cash and Online pots, with a pot on each payment mode, All/Cash/Online filters, and per-pot opening balances (#19, #20, #21, #23).
- A labelled-rows Add sheet with a note mode and recent notes, a themed When picker, and same-day category grouping (#25, #26).
- A category filter on Home with all-time In and Out totals, and a month list under the Calendar grid (#28, #31).
- Behavioral nudges based on your logging and spending, replacing the daily reminder (#41, #49).
- Back and forward arrows between onboarding steps (#36).

### Changed
- Amounts are whole rupees with no decimals, entered on a faster keypad.
- Home and Reports are simpler: the Reports trend and month-vs-month views and the Home 14-day sparkline are gone (#40, #44).
- The balance counts every entry regardless of the start date (#43).

### Fixed
- Tab bar safe-area inset, eager tab mounting and freeze on blur (#22).
- The Add sheet, screens and dialogs stay above the keyboard (#27, #37).
- Live balance and language switch on Home (#30); labels, limits, copy and docs that disagreed (#47).

### Removed
- The Move money screens and sheets (the transfers table was dropped later, in 1.2.0).
- The daily reminder.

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

[1.2.0]: https://github.com/dhyan2815/Hisaab/releases/tag/v1.2.0
[1.1.0]: https://github.com/dhyan2815/Hisaab/releases/tag/v1.1.0
[1.0.0]: https://github.com/dhyan2815/Hisaab/releases/tag/v1.0.0
