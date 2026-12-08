# Hisaab

> *Rupee-rupee ka hisaab.* A local-first personal income and expense tracker for Android (primary) and iOS.

Log every income and expense in under 10 seconds, see where the money goes, and get warned by budgets before it's gone. Works fully offline (SQLite on device) and syncs to Neon Postgres through a Vercel API.

**Status:** early development, Phase 1 (`feat/phase-1`). Expo scaffold in place; features land task by task per the plan below.

## Planned v1 features

- Fast entry: amount keypad, category, payment mode, date/time, note (max 200 chars)
- Home list, calendar view, search and filters
- Reports: category donut, trend, month-vs-month
- Budgets (overall + per category) with 80% / 100% alerts
- Daily reminder and monthly summary notifications
- Optional Google sign-in, offline-first sync to Neon Postgres via Vercel (RLS per user)
- Export to CSV, Excel, PDF
- Android home-screen widget
- English and Gujarati, light/dark theme with Material You

INR only, all dates in `Asia/Kolkata`.

## Tech stack

Expo (React Native, TypeScript), Expo Router, SQLite + Drizzle, Vercel + Neon, react-native-paper, Reanimated.

## Getting started

```bash
npm install
npx expo start              # dev server
npx expo run:android        # development build on device/emulator (not Expo Go)
```

Checks:

```bash
npx tsc --noEmit            # typecheck, must be 0 errors
npx jest                    # tests (added from Task 1 onward)
```

## Docs

- [docs/Hisaab.md](docs/Hisaab.md): approved product spec
- [docs/2026-11-28-hisaab-v1.md](docs/2026-11-28-hisaab-v1.md): v1 implementation plan (5 phases, 18 tasks)
- [CLAUDE.md](CLAUDE.md): constraints and git workflow for contributors and agents
