# Hisaab release (Android APK)

## Build

The API URL is public (not a secret) and lives in `eas.json` (`build.base.env`), so cloud builds
get it without a local `.env`. No other `EXPO_PUBLIC_*` values exist: there is no sign-in yet,
so no Google/Supabase keys and no OAuth SHA-1 to register.

```sh
npx eas-cli login                                  # once
npx eas-cli build -p android --profile preview     # → APK download URL
npx eas-cli build -p android --profile production      # → AAB for Play Store
npx eas-cli build -p android --profile production-apk  # → production APK to install directly
```

The widget, notifications and SQLite are native modules: test on a development or preview
build, never Expo Go (`npx eas-cli build -p android --profile development` for a dev client).

## Smoke checklist (on a phone)

Mark each line ✅/❌ and note the device + Android version.

1. Fresh install → splash → onboarding (language, balance) → Home. No spinner anywhere.
2. Airplane mode on: add 3 entries (one with a note containing `, " = <b>`) → they show on Home,
   Calendar, Reports.
3. Airplane mode off → Settings → Backup shows "Backed up …" within a few seconds; rows are in
   Neon (`select count(*) from entries` in the Neon console).
4. Edit one entry, delete one, tap Undo → state is right; backup status returns to "Backed up".
5. Budgets: set an overall limit just above the month's spend, add an expense crossing 80% →
   one notification; delete and re-add it → no second 80% notification.
6. Nudges: 4 a day at random times 09:00–22:00 IST; none arrive outside that window.
7. Widget: long-press home screen → Widgets → Hisaab → place it. Add an expense in the app →
   widget amounts update. Tap "+ Add" on the widget → app opens with the Add sheet.
8. Export: Settings → Export → Excel and PDF each open from the share sheet (Google Sheets /
   a PDF viewer). The note from step 2 appears as plain text; the `=` cell is not a formula.
9. Settings → Language → ગુજરાતી: tabs, categories, month names, widget switch to Gujarati.
10. Settings → Theme → Dark, then System: colours follow; red = expense, green = income.
11. Smoothness: seed ~500 entries (dev build), scroll Search and Calendar → Day detail. Perf
    Monitor (dev menu) shows JS and UI ≥ 55 fps, no visible stutter.
12. Settings → Delete all my data → type DELETE → app restarts at onboarding; Neon has no rows
    for the old id.

Known limits (v1): backup is per install (reinstall = new identity, old backup unreachable until a
real sign-in is added); no iOS widget; iOS needs the Apple Developer Program for a device build.

## Before merging the release PR

- `npx jest` all pass, `npx tsc --noEmit` 0 errors.
- After merge, tag on `main` only if Dhyan says yes: `git tag v1.0.0 && git push origin v1.0.0`.
