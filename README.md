# Hisaab

> *Rupee-rupee ka hisaab.* A local-first personal income and expense tracker for Android (primary) and iOS.

Log every income and expense in under 10 seconds, see where the money goes, and get warned by budgets before it's gone. Works fully offline (SQLite on device) and syncs to Neon Postgres through a Vercel API.

**Status:** v1.5.0. See [CHANGELOG.md](CHANGELOG.md) for release notes.

## Features

- Fast entry: amount keypad, category, payment mode, date/time, note (max 200 chars); add or edit categories and payment modes without leaving the sheet
- Home list, calendar view, search and filters (Home and Calendar each filter by type and category)
- Optional balance, split into Cash and Online
- Reports: category donut (spending and income), budget bars
- Budgets (overall + per category) with 80% / 100% alerts
- Three daily nudges based on your logging and spending, and a monthly summary notification that shows no amounts
- Optional Google sign-in (one phone at a time per account), offline-first sync to Neon Postgres via Vercel (RLS per user)
- Export to Excel or PDF, filtered by category; open the file (Android) or share it
- Android home-screen widget
- English and Gujarati, light/dark Midnight Ledger theme
- Crash reports (Sentry, EU) and usage and timing data (Expo), with no amounts, notes or names

INR only, all dates in `Asia/Kolkata`.

## Tech stack

Expo (React Native, TypeScript), Expo Router, SQLite + Drizzle, Vercel + Neon, react-native-paper, Reanimated.

## Getting started

```bash
npm install
npx expo start              # dev server
npx expo run:android        # development build on device/emulator (not Expo Go)
npm run preview             # phone-sized browser window, live edits, no build; cloud backup off
```

Checks:

```bash
npx tsc --noEmit            # typecheck, must be 0 errors
npx jest                    # tests (added from Task 1 onward)
```

## Docs

- [docs/Hisaab.md](docs/Hisaab.md): approved product spec
- [docs/2026-11-28-hisaab-v1.md](docs/2026-11-28-hisaab-v1.md): v1 implementation plan (5 phases, 18 tasks)
- [docs/RELEASE.md](docs/RELEASE.md): build, release and server deploy runbook
- [docs/sentry-setup.md](docs/sentry-setup.md): crash reporting setup and checks
- [CLAUDE.md](CLAUDE.md): constraints and git workflow for contributors and agents
