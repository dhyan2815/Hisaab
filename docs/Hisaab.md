# Hisaab — Design Document

> *Rupee-rupee ka hisaab.* A personal income & expense tracker for Android (primary) and iOS.

| | |
|---|---|
| **Status** | ✅ Approved 2026-11-28 |
| **Date** | 2026-11-28 |
| **Owner** | Dhyan (sole user for v1; family later) |
| **Builder** | Claude Code |

Legend: items marked **(my call)** were filled in by Claude as sensible defaults, not chosen by you — correct any you disagree with.

---

## 1. Why this exists

- **Problem:** bank balance keeps dropping and it's unclear where the money goes.
- **Goal:** log every income/expense per date with a short note, quickly, and *see* where money leaks so spending can be controlled.
- **Prior art:** Splitwise (built for splitting, not personal tracking) and Google Sheets (too slow/manual on a phone). Hisaab must be faster than a sheet and focused on *your* money, not group splitting.
- **Audience:** you first; if it proves useful, family members install it and each track their **own, separate** data.

### Success looks like
- Logging an expense takes **under 10 seconds** (open → amount → category → save).
- At any moment you can answer: *"How much did I spend this month, on what, and is it more than last month?"*
- Budgets warn you **before** the money is gone, not after.

### Goals (v1)
- Fast daily logging of income & expense with date/time, category, payment mode, note.
- Optional running balance.
- Budgets (overall + per category) with alerts.
- Reports: category donut (spending and income), budget bars.
- Works fully offline; backed up to the cloud.
- English + Gujarati.

### Non-goals (v1)
- Bill splitting / shared groups (that's Splitwise's job).
- Named per-bank accounts (HDFC, SBI, wallets…). Cash vs Online pots are in scope since #19 (§3.4). Moving money between them is removed for good and will not come back.
- Recurring/automatic entries.
- Reading bank/UPI SMS automatically (planned for v2, Android only).
- Receipt photos.
- App lock (PIN/biometric).
- Investments, loans, net-worth tracking.

### Anti-goals (failure even if it "works")
- Logging feels slower than typing in Google Sheets.
- App is blank or stuck without internet.
- Data lost when phone is lost/changed.
- One family member can see another's data.

---

## 2. Locale & formats

- **Currency:** INR only, `₹` symbol, Indian digit grouping — `₹1,00,000.00`. **(my call: `Intl.NumberFormat('en-IN', {style:'currency', currency:'INR'})`)**
- **Timezone:** IST (`Asia/Kolkata`). Entry's "date" = calendar date in IST.
- **Date display:** `28 Nov 2026`, time `1:40 PM`. **(my call)**
- **Month cycle:** always the 1st → last day of calendar month.
- **Languages:** English (default) + Gujarati, switchable in Settings.

---

## 3. Features (v1)

### 3.1 Entries
Each entry has:

| Field | Required | Notes |
|---|---|---|
| Type | ✅ | Expense / Income |
| Amount | ✅ | Stored as integer **rupees** (whole rupees, no decimals) to avoid float errors **(my call)** |
| Date & time | ✅ | Defaults to now (IST); editable to any past/future date |
| Category | ✅ | From category list |
| Payment mode | ✅ | From payment-mode list **(my call: required, defaults to last used)** |
| Note | ❌ | Short free text (max ~200 chars) **(my call)** |

- Create, edit, delete any entry at any time.
- **Delete:** removed instantly with a 5-second **Undo** snackbar.
- **Repeat last:** a "repeat last entry" shortcut in the add sheet. (Favorites templates were removed; the `favorites` table is kept, unused, for existing data and sync.)

### 3.2 Categories
- Ships with ~15 Indian-context presets, separate for expense and income, each with icon + color. **(my call — proposed list)**
  - Expense: Food & Dining, Groceries, Fuel, Transport, Rent, Bills & Utilities, Mobile/DTH Recharge, Shopping, Health, Education, Entertainment, EMI/Loan, Gifts & Family, Personal Care, Other.
  - Income: Salary, Business, Freelance, Interest, Gift Received, Refund, Other.
- User can add, rename, recolor, re-icon, and hide categories. Hidden categories stay on old entries. **(my call: hide instead of hard delete)**

### 3.3 Payment modes
- Presets: UPI, Cash, Debit Card, Credit Card, Net Banking.
- User can add custom ones (e.g. "GPay", "HDFC Credit Card"), rename, hide.

### 3.4 Balance (optional)
- Asked during **onboarding** ("Track your balance?"); also a toggle in Settings. Off unless you turn it on.
- When on: user enters an **opening balance** and a **start date**.
- `Balance = opening + Σ income − Σ expense` (every entry counts, whatever its date; the start date is only shown, #40).
- Shown at the top of Home. Single total by default. The total sits beside its wallet icon and label on a stitched wallet pocket (#102); overdrawn, it shows a minus in soft red.
- **Cash vs Online (#19, opt-in):** Settings toggle "Track cash and online separately". Each payment mode belongs to a pot, Cash or Online (preset Cash → Cash; UPI, Debit Card, Credit Card, Net Banking → Online; custom modes pick). An entry's pot comes from its mode. Each pot has its own opening balance and start date, but nobody types those: Settings asks in two steps what is in the bank now and what cash is in hand now, and works out the opening so Home shows exactly that. Home shows Cash and Online as two cards in a wallet with the total; tapping a card shows its all-time In and Out, and both can be open. Separate All / Cash / Online tabs filter Home, Calendar and Reports, and float at the top while scrolling, on a see-through bar that blurs the rows behind it (solid on Android 11 and older); Search filters by pot too; the widget shows the split (the monthly summary shows no amounts, #103). Toggle off = single total as above.

### 3.5 Budgets
- Configured on a **Budgets** page inside Settings.
- **Overall monthly limit** (optional) + **per-category monthly limits** (optional, any categories).
- Resets on the 1st of every month.
- **Alerts:** local notification when a save pushes a budget past **80%** and again past **100%**; each threshold fires once per budget per month. **(my call: thresholds 80/100)**
- Home shows the overall budget progress bar; Reports shows per-category bars.

### 3.6 Reports
All for a selectable month (default: current month):
1. **Category donut** — spending share by category and income share by category; tap slice → entries list.
2. **Budget bars** — per-category and overall budget progress for the month (see 3.5).
3. **Calendar view** — its own tab (see 4.2).

### 3.7 Search & filters
- Search note text.
- Filter by type, category, payment mode, date range, amount range.
- Results show total of filtered entries.
- Home and Calendar each have their own quick filter by type and category (header icon, same sheet, removable chips). On Calendar it narrows the month on screen: Earned and Spent follow the categories, while a type narrows only the grid and the list. Balance stays whole, and tapping a date opens the whole day (#111).

### 3.8 Notifications (all local, on-device)
- **Nudges (#41):** 3 a day at random times, one in each third of 09:00–21:00 IST. The first two carry data-driven messages (low balance, overspending, milestones; "no expense logged" only fills a data slot nothing else took), the third is always general. Always on; there is no in-app switch. Budget alerts and the monthly summary are outside this cap, and an alert saved outside 09:00–21:00 IST is held until 09:00. They may show amounts, except the "you saved money last month" nudge on the 1st, which never does (#103). The API serves 30 lines per category in English and Gujarati; the phone caches them and schedules 7 days ahead. Details: `docs/superpowers/specs/2026-12-08-behavioral-nudges-design.md`.
- **Budget alerts:** see 3.5.
- **Monthly summary:** on the 1st at 9:00 AM IST: "November summary" / "Your whole month, in one glance." No amounts and no category, because a locked phone can show the text to anyone (#103). Always on; there is no in-app switch. A month with no entries sends nothing. Tapping it opens Reports on that month. **(my call: time)**
  - Implementation note: the phone checks again **every time an entry is saved/edited/deleted and after every sync**, so the notification is there only when the month has entries.

### 3.9 Android home-screen widget
- Shows today's spend and month's spend + a **"+ Add"** button that opens the add sheet directly.
- Refreshed whenever an entry changes.
- Android only (iOS widget deferred).

### 3.10 Export
- Choose date range → pick **Excel (.xlsx)** or **PDF** → choose categories (nothing selected on a side means all of it) → **Open** (the phone's own PDF/Excel app) or **Share** (#54). Both put income on the left and expense on the right, with category totals. The PDF is A4 and groups entries under their category; its page breaks are worked out in `src/export/paginate.ts`, because the print WebView has no JavaScript. Files are named `Hisaab Statement - Dec 2026.<ext>`.
- Shared via the system share sheet (save to Files/Drive, WhatsApp, email).

### 3.11 Account & data
- Optional sign-in with **Google**. Without it, the app uses a device identity. Apple sign-in is not built.
- Each user sees **only their own data**.
- **Delete account** (wipes cloud + local data) — required by App Store rules. **(my call)**
- Sign out: first **pushes all unsynced entries**; if offline with unsynced data, sign-out is **blocked with a warning** ("3 entries not backed up yet — connect to internet first"). Only after a clean sync is local data cleared. **(my call)** The server then cancels the old token (`POST /api/signout`); if that call can't get through, the token lasts until the next Google sign-in.
- **One phone at a time:** signing in on phone B downloads everything phone A had backed up, and signs A out the next time A contacts the server (#101). If nothing is waiting on A, its data is cleared and the sign-in screen says why. If changes are waiting, nothing is cleared: A asks to sign in again to save them, which signs B out. Choosing a different Google account there warns first, because it removes the waiting changes.

---

## 4. UI / UX

Decisions made in the visual mockup session:

| Decision | Choice |
|---|---|
| Navigation | **4 tabs + center Add button** |
| Add flow | **Quick bottom sheet + numeric keypad** |
| Theme | **Light + Dark, follows phone**, manual override in Settings |
| Visual style | **Midnight Ledger**, a fixed palette on every platform (no Material You) |
| Money colors | Red = expense, Green = income **(my call)** |
| UI library | **React Native Paper** (Material 3) |
| Motion | **Subtle & quick** (150–300 ms, respects "reduce motion") |
| Transitions | **Native per platform** (Android Material, iOS push + swipe-back); tabs cross-fade |
| Polish | **Haptic feedback**, **animated numbers & charts**, **skeleton placeholders** (first sync on a new phone only) |
| Loading | **No spinners anywhere** — splash until local DB ready, then instant local data |
| Swipe actions on entries | Not included |

### 4.1 Bottom navigation
```
+-------------------------------+
|  🏠     📅     (+)    📊    ⚙️ |
| Home  Calendar  Add Reports Settings |
+-------------------------------+
```
The bar is a see-through glass pill floating above the page (solid on Android 11 and older), on every page (#102). Add is a round button in the center; on a day's page it fills in that date. Scrolling down shrinks the bar to its icons, without labels. Scrolling up, reaching the top or changing tab brings it back, and so does a page that becomes too short to scroll. On Search it stays full, because the totals sit right above it. Page titles stay flat.

### 4.2 Screens (14)

| # | Screen | Reached from | Purpose |
|---|---|---|---|
| 1 | **Sign-in** | First launch | Google button (optional) |
| 2 | **Onboarding** (2 steps) | After first sign-in | Language → "Track balance?" (+ opening balance) |
| 3 | **Home** (tab) | — | Balance (if on), today's in/out/net (the filter's totals while a category filter is on), month budget bar, recent entries, search icon |
| 4 | **Add / Edit sheet** | Center + / tap entry / widget | Expense⇄Income, keypad, category chips, payment chips, note, date-time, repeat last, Save |
| 5 | **Calendar** (tab) | — | Month grid; no amounts on the dates: a darker shade means more spent (compared with the month's other days), a green + means income that day, and a stacked edge on the date or on the + means more than one; legend below; Today icon while another month shows; filter icon (type, categories); tap date → Day detail |
| 6 | **Day detail** | Calendar date | That date's entries + totals; add entry pre-filled with that date |
| 7 | **Reports** (tab) | — | Month picker; spending and income donuts, budget bars |
| 8 | **Search & filter** | Home search icon | Search + filters + filtered total |
| 9 | **Settings** (tab) | — | Passbook card (you + a backup cloud button; the email line shows the backup status after a tap and stays red when backup needs you), tiles to 10–12 and 14 that show how things stand, then Balance on Home, theme and language, each in a bottom sheet |
| 10 | **Categories** | Settings | Manage expense/income categories |
| 11 | **Payment modes** | Settings | Manage payment modes |
| 12 | **Budgets** | Settings | Overall + per-category limits |
| 14 | **Export** and **Account** | Settings | Export: Excel and PDF. Account, from the passbook card: name, email, phone, backup, sign out, delete all data |

### 4.3 Add sheet (most-used screen)
```
[ Expense | Income ]
      ₹ 320
 ⭐ Chai ₹20   ⭐ Metro ₹40   ↻ Repeat last
 🍔 Food  ⛽ Fuel  🏠 Rent  💡 Bills  +
 UPI  Cash  Card  +
 📝 lunch with team
 📅 28 Nov 2026, 1:40 PM
 [1][2][3]
 [4][5][6]
 [7][8][9]
 [.][0][⌫]          [ Save ]
```
Target: amount + 2 taps + Save.

---

## 5. Approaches considered

### 5.1 Framework
| Option | Trade-off | Picked |
|---|---|---|
| Flutter | Best Material You support; Dart | |
| **React Native (Expo)** | JS/TS, huge ecosystem, fast iteration; Material You via library | ✅ **your pick** |
| Native Kotlin + Swift | Best feel, double the work | |

### 5.2 Backend
| Option | Trade-off | Picked |
|---|---|---|
| Firebase | Built-in offline sync, least code | |
| **Vercel API + Neon** | Postgres + SQL; offline needs local SQLite + custom sync | ✅ **your pick** (replaced Supabase, 28 Nov 2026) |
| SQLite + Google Drive file | Zero cost, no live sync | |

### 5.3 Offline strategy
| Option | Trade-off | Picked |
|---|---|---|
| **Local-first SQLite + simple sync** | Always fast/offline; moderate custom code | ✅ **your pick** |
| PowerSync | Less code; extra third-party service | |
| Online-first + retry queue | Simpler; poor on weak network | |

### 5.4 Distribution
**APK now, stores later** ✅ — sideload APK on your Android for v1 (free). When family joins: Google Play (~₹2,100 one-time) and Apple App Store (~₹8,300/year Apple Developer Program, required to install on iPhones).

---

## 6. Tech stack

| Layer | Choice |
|---|---|
| Language | **TypeScript** **(my call)** |
| App framework | **Expo (React Native)**, development builds via **EAS Build** (not Expo Go — widget & native sign-in need native code) |
| Navigation | **expo-router** (file-based, tabs) **(my call)** |
| UI kit | **react-native-paper** (Material 3) themed with the Midnight Ledger palette **(my call)** |
| Local DB | **expo-sqlite** + **Drizzle ORM** (typed queries, migrations, live queries) **(my call)** |
| Cloud | **Vercel** functions (`server/api`) + **Neon** Postgres with Row Level Security |
| Auth | Device identity `{userId, token}`; optional Google sign-in (**@react-native-google-signin/google-signin** → `POST /api/auth/google`). Apple sign-in is not built |
| Charts | **react-native-gifted-charts** (donut, bar) **(my call)** |
| Notifications | **expo-notifications** (local, scheduled) |
| Widget | **react-native-android-widget** (Expo config plugin) **(my call)** |
| i18n | **i18next** + **react-i18next** + **expo-localization** (en, gu) **(my call)** |
| Export | **xlsx-js-style**, **expo-print** (PDF), **expo-sharing**, **expo-file-system** |
| Dates | **date-fns** + **date-fns-tz** pinned to `Asia/Kolkata` **(my call)** |
| Secure storage | **expo-secure-store** for auth session **(my call)** |

---

## 7. Data model

Same tables exist in **local SQLite** and **Neon Postgres**. All IDs are client-generated **UUIDs** so entries can be created offline.

Common sync columns on every table: `id uuid PK`, `user_id uuid`, `created_at`, `updated_at` (client clock, for conflict resolution), `deleted_at` (soft delete, needed for sync). Neon also has `server_seq` (server sequence, pull cursor — see §8). Local SQLite also has `dirty boolean` (unsynced change).

### `entries`
| Column | Type | Notes |
|---|---|---|
| type | text | `expense` \| `income` |
| amount_rupees | bigint | > 0 |
| occurred_at | timestamptz | UTC; displayed in IST |
| occurred_date | date | IST date, indexed — for calendar/day queries |
| category_id | uuid → categories | |
| payment_mode_id | uuid → payment_modes | |
| note | text null | ≤ 200 chars |

### `categories`
`name`, `type` (expense/income), `icon`, `color`, `sort_order`, `is_preset`, `hidden`.

### `payment_modes`
`name`, `icon`, `sort_order`, `is_preset`, `hidden`.

### `budgets`
`category_id` (null = overall), `limit_rupees`. One row per scope; applies every month.

### `budget_alerts_sent`
`budget_id`, `month` (`YYYY-MM`), `threshold` (80/100) — prevents repeat alerts.

### `favorites`
`label`, `type`, `amount_rupees`, `category_id`, `payment_mode_id`, `note`, `sort_order`.

### `settings` (one row per user)
`language` (`en`/`gu`), `theme` (`system`/`light`/`dark`), `balance_enabled`, `opening_balance_rupees`, `balance_start_date`, `reminder_enabled` and `reminder_time` (unused since #41, kept for older app versions), `summary_enabled` (unused since #103, kept for the same reason).

### Security
- **Row Level Security** on every synced table: each request runs as role `hisaab_app` with `app.user_id` set, and sees only that user's rows.
- The app holds only its own bearer token; database credentials stay on the server.
- The app sends crash reports to Sentry (EU), with no amounts, notes or names.
- The app sends startup and screen-timing metrics (Expo Observe) and usage data (Expo Insights) to Expo, tied to a random per-installation ID, with no amounts, notes or names. Search text and amount filters are stripped from route data; Observe error capture stays off.
- Check constraints in Postgres: `amount_rupees > 0`, `type in (...)`.

---

## 8. Sync design

- **Source of truth for the UI = local SQLite.** Every write goes to SQLite first (instant), marked `dirty`.
- **Push:** when online, send all `dirty` rows to `/api/push` (upsert), then clear `dirty`.
- **Pull:** `/api/changes` returns, for every table in one request, the rows where `server_seq > cursor` (cursors stored locally); upsert into SQLite. `/api/pull` does the same for one table: later pages, older apps, and servers without `/api/changes`.
  - `server_seq` is set **by Postgres** (trigger on insert/update) and used **only** as the pull cursor. This avoids missed edits when a phone's clock is wrong or an offline edit is pushed late.
- **Conflicts:** last write wins by client `updated_at`.
- **Deletes:** soft delete (`deleted_at`) so other devices learn about them; purge locally after sync **(my call)**.
- **Triggers:** on app start, on app foreground, after each write (debounced ~2 s), on network reconnect.
- First sign-in on a new phone = full pull → all history restored.

---

## 9. Build & release

- **v1:** EAS Build → Android **APK** (`preview` profile), installed directly on your phone.
- iOS code kept working and tested on the **iOS Simulator** (free).
- ⚠️ Installing on a **real iPhone** requires the paid **Apple Developer Program (~₹8,300/year)**. Until that's paid, iOS = simulator only.
- **Later (family rollout):** Play Store (AAB) + App Store/TestFlight; needs privacy policy page and store listings.

---

## 10. Roadmap after v1

- v2: Android bank/UPI **SMS auto-detect** (suggest entries; you confirm). Note Google Play restricts SMS permission — may stay APK-only.
- Recurring entries (rent, SIP, subscriptions).
- App lock (biometric + PIN).
- Receipt photos.
- Named per-bank accounts (grow from the Cash/Online pots).
- iOS widget.
- Hindi language.

---

## 11. Left to the builder

- Exact icon set and preset colors.
- Exact Gujarati translations (to be reviewed by you).
- Chart styling details within the Midnight Ledger theme.
- Folder structure, state handling, test setup.

---

## 12. Decision log (from Q&A)

| Topic | Decision |
|---|---|
| Purpose | Control falling bank balance |
| Users | Self now; family later, separate data |
| Platforms | Android primary + iOS |
| Locale | INR, India, IST |
| Entry fields | Amount, date/time, category, payment mode, note |
| Storage | Phone + cloud backup |
| Balance | Optional, single total; optional Cash + Online split (#19) |
| SMS auto-read | Later (v2) |
| v1 extras | Monthly budgets + alerts, daily nudges, export Excel/PDF |
| Reports | Category donut (spending and income), budget bars |
| Categories | Presets + custom |
| App lock | None for now |
| Navigation | 4 tabs + center Add |
| Add flow | Quick sheet + keypad |
| Theme | Light + Dark, follow system |
| Style | Midnight Ledger (replaced Material You) |
| Framework | React Native (Expo) |
| Backend | Vercel API + Neon |
| Login | Optional Google (Apple not built) |
| Distribution | APK now, stores later |
| Offline | Local-first + simple sync |
| Budgets | Overall + per category, configured in Settings |
| Month cycle | Always 1st |
| Payment modes | Presets + custom |
| Convenience | Search & filters, repeat last, Android widget, monthly summary |
| Delete | Undo snackbar |
| Language | English + Gujarati (Settings) |
| Name | **Hisaab** |
| Screens | 14 as listed in §4.2, incl. 2-step onboarding |
| Balance prompt | Asked during onboarding, toggle in Settings |
| Notification defaults | 3 nudges a day (09:00–21:00), summary 1st 9:00 AM, alerts 80%/100% |
