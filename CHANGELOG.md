# Changelog

All notable changes to Hisaab are recorded here. Versions follow [Semantic Versioning](https://semver.org/).
The app version lives in `package.json` and `app.json` (`expo.version`); Android build numbers are managed by EAS.

## [Unreleased]

## [1.5.0] - 2027-01-02

### Added
- Crash reports help fix bugs: they go to Sentry (EU) with the error, phone model, Android and app versions and a random install ID. No amounts, notes, names or email.
- The app sends startup and screen-timing figures and usage data to Expo, tied to a random install ID. No amounts, notes or names.

### Changed
- Settings: a small cloud button on the top card replaces the wide backup button, and the email line shows how the backup stands. Tap the cloud to back up (#126).
- All / Cash / Online: the bar that floats while you scroll is now see-through glass, with a filled pill on the chosen one and easier-to-read words. On Android 11 and older it stays solid.
- The bottom tab bar has the same glass look, with easier-to-read labels. On Android 12 and newer it is see-through without blur; on Android 11 and older it is solid.

## [1.4.5] - 2026-12-30

### Changed
- PDF export: a new design on A4. An indigo header like Home's wallet shows the month, the net amount and how much of the income was spent. Below it, entries sit under their category with its icon and total, income on the left and expense on the right, and one line at the end sums it up. Every page has a page number.
- Settings: a new page that fits on one screen on most phones. A passbook card on top shows who you are and whether your entries are backed up. Four tiles open Budgets, Categories, Payment modes and Export, and already show how things stand, such as how much of this month's budget is left.
- Settings: "Balance on Home", Theme and Language show what they are set to, and open in a sheet from the bottom. The balance sheet shows Home's wallet, so you see what each switch does.
- Settings: name, email, phone, backup, sign out and "Delete all my data" moved to an Account page, behind the card.
- Calendar: a calmer month grid. Dates no longer show amounts: a darker shade means more spent, a green + means you earned that day, and a stacked edge means more than one. Tap a date for its amounts. One big day, like rent, no longer makes all other days look the same.
- Calendar: while you look at another month, a Today icon beside the filter takes you back.

### Fixed
- Tab bar: on Android, the labels no longer shrink to a tiny size when the phone's font size is above the default (#114).
- Budgets: a category without a limit says "None" in full instead of a cut "No limit", and a limit you type is shown with commas (1,00,000).
- Reports: "100%" stays on one line with large text.
- Gujarati: dates on screen use Gujarati month names everywhere.
- PDF export: joined Gujarati letters no longer fall apart, as in ખર્ચ.
- One of something now reads right: "1 category" and "1 mode" in Settings, "1 entry" in the PDF.
- Budgets: a long category name wraps instead of being cut, and a tap anywhere in a limit box starts typing.
- The ✕ on note and date chips is easier to tap: on Android only the small icon itself responded.
- Calendar: today's date stays readable on the darker spending shades.
- Add entry: Save no longer hides behind the navigation bar on small phones. When space is short, the part above the number pad scrolls.
- PDF export: no more blank page after each page on some Android phones.
- Budgets: a large category limit, up to ₹99,99,99,999, shows in full.
- Android: the navigation buttons are dark in the light theme, so they can be seen.
- Large text: notes get their own line in the entry list, and category, date and time are no longer cut off when adding or editing an entry.

## [1.4.0] - 2026-12-25

### Added
- Calendar: a filter icon beside search, with the same sheet as Home. Pick a type or categories to see only those entries in the month grid and the list. The filter stays on when you change month and is separate from Home's (#111).

### Changed
- Home, Calendar and a day's page: in an open group, a line with a rounded branch to each entry replaces the straight line on the left (#111).
- Navigation: the tab bar now floats over the page as a rounded pill, with a round Add button in the center on every page. It shrinks to icons while you scroll down and comes back when you scroll up, reach the top or change tab. On a day's page, Add still fills in that date (#102).
- Tab icons make one small movement when their tab opens (#102).
- Home: the balance is now a stitched wallet pocket with cut corners that show the Cash card behind it, engraved like a banknote. A soft light crosses it when the balance changes (#102).
- Home: the balance amount now sits beside its label, in line with Cash and Online and with a wallet icon of its own.
- Home: a clear gap between the + or − and the amount on the wallet cards.
- Calendar and Reports: in the month grid, the current month has a blue border while you're looking at another month.
- Settings: "Cash & online balances" now asks two plain questions, one screen each: how much is in your bank and how much cash you have right now. Hisaab matches Home to your answers, and there is no date to pick.
- Settings: the line under "Cash & online balances" shows what you have now, not the starting amounts.
- Faster start: the launch screen is shorter, Android builds carry the fonts natively, and Calendar, Reports and Settings load one at a time just after Home appears.
- Smoother pages: scrolling, switching tabs and saving an entry redraw only what changed, and pages no longer restart their transition.
- Search reads long results a page at a time as you scroll. The count and totals at the bottom still cover every match.
- Balances are added up by the database instead of by loading every entry, and a new index speeds up the newest-first lists.
- Saving is quicker on the phone (SQLite WAL mode). Budget alerts, the monthly summary, nudges and the widget update just after the entry sheet closes, or at once if you leave the app.
- A large first sync is stored in small steps, so the screen stays responsive.
- Smaller app: only the font weights in use are bundled, Android no longer carries four of them twice, an unused icon font is left out, and the date library is gone.
- Smaller APK files: they hold the code for ARM phones only, not for x86 emulators.
- Lighter backup: a sync fetches changes with one request instead of seven (`GET /api/changes`; deploy the server to turn it on, until then the app uses the old calls).
- Saving an entry no longer schedules all 21 nudges again, only those whose text or time changed.
- Monthly summary: a short notification with no amounts, so a locked phone doesn't show your money. Tapping it opens Reports on the finished month. It is always on now (the switch in Settings is gone), and a month with no entries sends nothing (#103).
- The nudge about last month's savings, on the 1st, no longer shows the amount (#103).

### Fixed
- Back (swipe or button) now closes the open sheet from the moment it starts to open. Before, the page behind the Add / Edit entry sheet went back for about 1.5 seconds after it opened, and the filter sheet never closed on Back (#111).
- Add / Edit entry: Back while typing a note hides the keyboard and brings the amount and Save back (#111).
- First-time setup: Back goes one step back instead of leaving the app (#111).
- The entry sheet, switches, the Add button and drag-to-reorder no longer bounce (#111).
- Calendar and the date picker: Sunday stays in its own column on Android instead of wrapping to the next row.
- Two phones: when you sign in with the same Google account on another phone, the first one now signs out by itself the next time it contacts the server. Changes it hadn't backed up are kept, and it asks you to sign in again to save them. Before, it looked signed in while every backup, Sign out and Delete all my data failed (#101).
- Backup: a stalled connection now fails after 60 seconds, so the next backup can run. Before, it could block backups until the app was restarted.
- Settings: a starting amount below zero shows with its minus, and saving without typing keeps it instead of changing it to ₹0.

### Security
The first needs the new app and the new server (deploy the server first; the app ignores a server without it). The others are server only, so they apply to installed apps as soon as the server is deployed. Run `server/migrations/007_deleted_users.sql` first (#99).
- Sign out: the server now stops accepting the phone's old sign-in token (`POST /api/signout`, #101). Offline sign-out works as before; that token then lasts until your next Google sign-in.
- Delete all my data: a backup still running, or an older phone, can no longer create the deleted account again.
- The API refuses oversized names and other text, marks personal answers as not cacheable, and no longer serves its own source files.

## [1.3.0] - 2026-12-23

### Added
- Calendar and Reports: tap the month name to pick a year and month from a grid.

### Changed
- Home: the balance is now a wallet. Cash and Online are two cards tucked into a deep indigo pocket with the total; tap a card to see its all-time In and Out. Each card opens on its own.
- Home: Today shows the net beside the title and one bar of money in against money out, in place of the three boxes. Tapping In or Out still filters the list.
- Home, Calendar and Reports: new All / Cash / Online tabs with icons. They stay at the top as you scroll, switching keeps your place, and they don't affect the wallet cards.
- Calendar: the month grid sits on a card like the report sections. On Calendar and Reports the month name is closer to the tabs.
- Softer shadows in both themes, and smoother motion when you switch tabs, months and cards. Reduce-motion turns the motion off.

### Fixed
- Home: Cash and Online amounts no longer run into each other when the totals are large, in English and Gujarati and at large font sizes (#78).
- Large amounts shrink to fit instead of ending in "…". Calendar day cells shorten them from ₹1 lakh.
- Sheets and dialogs stay clear of the Android navigation bar, and Reset and Apply stay pinned at the bottom of the filter sheet (#80).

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

Second release of Hisaab: a full Midnight Ledger redesign, Google sign-in with cloud backup tied to your account, Cash and Online balances, and smarter notifications.

### Added
- **Google sign-in**: sign in during onboarding, then edit your name, email and phone under Settings → Account, or sign out. Backup now belongs to your account instead of one install, and returning accounts skip onboarding and restore their data on a new phone.
- **Cash and Online balances**: an optional "Track cash and online separately" setting. Every payment mode belongs to a Cash or Online pot, with opening balances for each, an All / Cash / Online filter on Home, Reports and Search, a Pot column in exports, and a Cash / Online split in the widget and monthly summary.
- **Behavioral nudges**: 4 nudges a day at random times between 09:00 and 22:00 IST (no expense logged, overspending, low balance, milestones, general), in English and Gujarati. Messages are served by the API, cached on the phone and refreshed in the background.
- **Home**: category filter with all-time In / Out totals, 15-entry pages with Load more and Back to top, and same-day entries of one category folded into an expandable group.
- **Calendar**: the month's entries listed below the grid, with Earned, Spent and closing Balance and a Cash / Online filter.
- **Reports**: Income by category next to Spending by category; tap a slice to open Search for that category and month.
- **Add sheet**: labelled rows, a note mode with recent notes you can hide, and a themed date and time picker with day chips, meal chips and drag-to-adjust hour and minute. Future times are blocked.
- **Categories & payment modes**: delete any of them, with Undo and an impact summary, drag to reorder, restore defaults, and compact colour and icon pickers (24 colours, 93 icons). Old entries keep the names of deleted items.
- **Navigation**: the tab bar stays on sub-pages, back goes through history, and a double back exits.

### Changed
- **Midnight Ledger theme**: new palette, Inter Tight for every amount and Mukta Vaani for Gujarati, redesigned screens, widget and notification accent, and matching light and dark splash screens. Red is expense and green is income. This replaces Material You colours.
- **Whole-rupee money**: amounts are stored as integer rupees instead of paise, with no decimals in input, display, notifications, widget or exports. Existing data is converted on upgrade (rounded half up, minimum ₹1). The maximum amount is ₹99,99,99,999.
- **Keypad**: responds on touch-down, has a 00 key, and repeats when you hold backspace.
- **Home and Reports**: simpler layout. Home shows Cash and Online rows with in, out and balance, and Reports covers the selected month only.
- **Balance**: counts every entry, whatever the start date.
- Income entries read "Received in", and budget percentages round down.

### Removed
- The 9:30 PM daily reminder, its Settings controls and its onboarding step. Nudges replace it.
- Move money transfers. Cash and Online balances are now opening amount plus income minus expense, so they shift by any transfers you recorded; the total balance does not change.
- The spend graph on Home, and the Trend and This month vs last month sections in Reports.

### Fixed
- Add sheet, screens and dialogs stay above the keyboard, and Save stays above the gesture bar.
- The keypad stays full-size when note chips are long.
- Home rows update when the language changes, and balance and totals always show the current amount.
- Sub-pages no longer redirect to Home, and the tab bar clears the system navigation bar.
- Large numbers no longer clip.

### Known limitations
- Signing in rotates your session. Signing in with the same account on a second phone signs the first one out until you sign in there again.
- Nudge delivery and the background refresh are not yet verified on physical devices, and the Gujarati lines are awaiting a native read.
- No iOS widget; iOS device builds need the Apple Developer Program.
- When the app is closed, the widget refreshes every 30 minutes; its labels show which day the amounts are for.

### Install
Download the Android build from EAS: `npx eas-cli build -p android --profile production-apk` for an APK, or `--profile production` for the Play Store AAB. See `docs/RELEASE.md` for the build steps and the smoke checklist.

### Development history
- Midnight Ledger UI overhaul (#17)
- Google sign-in and profile onboarding (#18)
- Cash vs Online pots, phases A and B (#20, #21)
- Manage presets: delete, reorder, compact pickers (#23)
- Add sheet, When picker and same-day grouping (#25, #26)
- Home category filter (#28), Calendar month list (#31)
- Home and Reports simplification (#44)
- Audit fixes (#47)
- Behavioral nudges (#49)

**Full changelog:** [[v1.0.0...v1.1.0](https://github.com/dhyan2815/Hisaab/compare/v1.0.0...v1.1.0)](https://github.com/dhyan2815/Hisaab/compare/v1.0.0...v1.1.0)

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

[1.5.0]: https://github.com/dhyan2815/Hisaab/releases/tag/v1.5.0
[1.4.5]: https://github.com/dhyan2815/Hisaab/releases/tag/v1.4.5
[1.4.0]: https://github.com/dhyan2815/Hisaab/releases/tag/v1.4.0
[1.3.0]: https://github.com/dhyan2815/Hisaab/releases/tag/v1.3.0
[1.2.0]: https://github.com/dhyan2815/Hisaab/releases/tag/v1.2.0
[1.1.0]: https://github.com/dhyan2815/Hisaab/releases/tag/v1.1.0
[1.0.0]: https://github.com/dhyan2815/Hisaab/releases/tag/v1.0.0
