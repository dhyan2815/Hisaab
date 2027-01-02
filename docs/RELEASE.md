# Hisaab release (Android APK)

## Build

The API URL and the Google web client ID are public (not secrets) and live in `eas.json`
(`build.base.env`), so cloud builds get them without a local `.env`. No secret is ever put in
`eas.json`.

```sh
npx eas-cli login                                  # once
npx eas-cli build -p android --profile preview     # → APK download URL
npx eas-cli build -p android --profile production      # → AAB for Play Store
npx eas-cli build -p android --profile production-apk  # → production APK to install directly
```

You can also start the build from the Expo dashboard (expo.dev → project `hisaab` → Builds → New
build) with the GitHub repo connected: pick branch `main`, then the exact commit hash of the merged
release PR, and the `production` or `production-apk` profile. Android build numbers
(`versionCode`) are bumped by EAS (`autoIncrement`); the app version comes from `app.json`.

`preview` and `production` builds upload source maps to Sentry, so they need `SENTRY_AUTH_TOKEN` in the matching EAS
environment (`docs/sentry-setup.md`, section 3). Crash reports are off in `development` builds.

The widget, notifications and SQLite are native modules: test on a development or preview
build, never Expo Go (`npx eas-cli build -p android --profile development` for a dev client).

## Smoke checklist (on a phone)

Mark each line ✅/❌ and note the device + Android version.

1. Fresh install → splash → onboarding (language, balance) → Home. No spinner anywhere.
2. Airplane mode on: add 3 entries (one with a note containing `, " = <b>`) → they show on Home,
   Calendar, Reports.
3. Airplane mode off → the cloud on the card at the top of Settings turns
   green within a few seconds, and a tap on it shows "Backed up …" in place of the email; rows are in
   Neon (`select count(*) from entries` in the Neon console). In the Vercel request log, `/api/changes`
   and `/api/push` return 200 (a 400 means the app and API disagree; see Backend compatibility).
4. Edit one entry, delete one, tap Undo → state is right; the cloud on the Settings card is green again.
5. Budgets: set an overall limit just above the month's spend, add an expense crossing 80% →
   one notification; delete and re-add it → no second 80% notification.
6. Nudges: at most 3 a day at random times 09:00–21:00 IST (none outside that window); a budget
   alert saved outside it arrives at 09:00.
7. Widget: long-press home screen → Widgets → Hisaab → place it. Add an expense in the app →
   widget amounts update. Tap "+ Add" on the widget → app opens with the Add sheet.
8. Export: Settings → Export → Excel and PDF each open from the share sheet (Google Sheets /
   a PDF viewer). The note from step 2 appears as plain text; the `=` cell is not a formula.
9. Settings → Language → ગુજરાતી: tabs, categories, month names, widget switch to Gujarati.
10. Settings → Theme → Dark, then System: colours follow; red = expense, green = income.
11. Smoothness: seed ~500 entries (dev build), scroll Search and Calendar → Day detail. Perf
    Monitor (dev menu) shows JS and UI ≥ 55 fps, no visible stutter.
12. Settings → the card at the top → Delete all my data → type DELETE → app restarts at onboarding; Neon has no rows
    for the old id.
13. Two phones, same Google account: sign in on B → A's entries appear. Open A → it is signed out, and the sign-in screen
    says why. Sign in on A, turn on airplane mode, add an entry, sign in on B, reconnect A → A keeps the entry and asks to
    sign in again; do it → the entry is backed up, and B is signed out when opened.

Known limits: backup follows the signed-in Google account or, without sign-in, the install (a
reinstall without sign-in starts a new identity and the old backup is unreachable); no iOS widget;
iOS needs the Apple Developer Program for a device build.

## Agent testers (optional, never blocks a PR or release)

AI testers use the app on Android emulators or iOS Simulators in GitHub Actions and report what breaks, with
screenshots. Use them before a release, or after a change to a screen.

- Start: GitHub → Actions → Agent testers → Run workflow, or
  `gh workflow run agent-testers.yml --ref <branch> -f phones=3`. `phones` is a number from 1 to 10
  (the first ones in the list), ids such as `gujarati-dark,tablet`, or `all` (17 Android phones, 10 at a
  time, about 40 minutes with a fresh build). A run tests one platform. There are no iOS testers now:
  add some to `personas.json` before using `-f platform=ios`.
- iOS runs can wait long for a Mac. When GitHub has none, the run is dropped after 15 minutes and starts the next
  one by itself, up to 8 times. Cancel the newest run to stop it.
- Read: the summary is on the run's page. `gh run download <run id>` gets `summary` and one
  `report-<tester>` per phone, kept for 14 days. Any signed-in GitHub user can open them.
- Each tester exports a PDF. The files from the phones are in the reports, under `pdf/`.
- Check the screenshots before you open an issue: a tester can misread a screen.
- Change who tests and what they do in `.github/testers/` (`personas.json`, `brief.md`).
- Not covered: Google sign-in, backup and sync. The build has no API URL, so production data is
  never touched. The smoke checklist above still applies.
- Each phone uses the Claude subscription behind the `CLAUDE_CODE_OAUTH_TOKEN` secret.

## Version, changelog and tag

1. Bump the version in `package.json`, `package-lock.json` (two places) and `app.json`
   (`expo.version`) together. `tests/lib/version.test.ts` fails if they drift.
2. Move the `[Unreleased]` notes in `CHANGELOG.md` under a dated `[X.Y.Z]` heading, add the compare
   link at the bottom, and update the status line in `README.md`.
3. Open the release PR `DEV` → `main`. After it is merged, everything ships from that merge commit:
   do the migration check (below) on every release, then, if `server/` changed, deploy it (see Server
   deploys), then build the same hash in EAS.
   Exception: a server change that removes something installed apps still use waits until those builds
   are gone (see Backend compatibility).
4. After the build passes the smoke checklist, tag on `main` only if Dhyan says yes:
   `git tag vX.Y.Z <merge-commit> && git push origin vX.Y.Z`, then publish the GitHub release.

Current release: 1.5.0 (tag `v1.5.0`). Earlier: 1.4.5 (30 Dec 2026), 1.4.0 (25 Dec 2026), 1.3.0 (23 Dec 2026), 1.2.0 (20 Dec 2026), 1.1.0 (9 Dec 2026), 1.0.0 (28 Nov 2026).

## Backend compatibility (read before any server change)

Installed apps keep running for weeks after a release, so the API must keep accepting what they
send. Never remove a synced table or column from `server/lib/sync.ts` while a still-installed build
uses it. On 18 Dec 2026 the API dropped `transfers` while production build 11 still synced it:
every sync failed with HTTP 400 (`unknown table transfers`) until the app was updated (#75).

- Removing a synced table: release the app without it first, wait until old builds are gone, then
  deploy the server change and run the drop migration.
- If the app must go second, make the server ignore the removed table (empty pull, no-op push)
  until old builds are gone.
- After any server deploy, smoke-test with the previous production build: push and pull must return 200.

## Migration check (every release, before the server deploy)

Nothing records which migrations the live database has, so ask the database:

1. In the Neon console, open the SQL editor on the production branch and run
   `server/scripts/check-migrations.sql`. It only reads. Every row should say `applied = true`.
2. For each `false` row, in number order, read the comment at the top of that migration. Run one that adds
   something now. Leave one that drops something until the old builds are gone (see Backend compatibility).
   From `server/`: `node --env-file=<pulled env> scripts/migrate.mjs migrations/NNN_name.sql`.
3. Run the check again. Deploy the server only when every migration it needs says `true`. Without
   `007_deleted_users`, for example, every sync fails with HTTP 500.
4. Delete the pulled env file: it holds the database password.

A new migration must add its own line to `check-migrations.sql`; a test fails until it does.

## Server deploys (Vercel)

The Vercel project `hisaab-api` is deliberately not connected to GitHub: pushing or merging to `main`
does not deploy it. Deploy by hand, from `main`, after merging the release PR.

Once per clone, link `server/` to the project. `.vercel/` is gitignored, so in an unlinked clone the
deploy command offers to set up a project, and accepting the defaults can create a new one that the app
never calls:

```sh
cd server && npx vercel link --project hisaab-api
```

Then, for each deploy, from the repo root:

```sh
git switch main && git pull --ff-only
git status --short          # must print nothing: the CLI uploads the files on disk, not a commit
cd server && npx vercel --prod
```

Run both `vercel` commands inside `server/`: the project's Root Directory setting is `.`, so the folder
you run them from is what gets deployed.

To see whether `server/` changed: `git diff --stat <last-deployed> main -- server`, where
`<last-deployed>` is the commit the live server was deployed from. Use a release tag only if the server
was deployed from that release; tags are optional, so the latest one may be older or newer than the live
server.

- The live API changes at once, before any phone has the new app. The server change must work with
  the app version people already have (see above).
- Migrations are not automatic: do the Migration check above first. Always give `migrate.mjs` the file:
  without it the script applies `schema.sql`, which is for an empty database.
- Only `server/public/` is served as files. Keep that folder, and never put anything private in it: without it, Vercel
  publishes everything in `server/` that isn't a function.
- The API has no rate limit, on purpose (decided 24 Dec 2026 in #99, kept in #101). Look at it again when the app has more
  users, or when requests or database usage jump. The app is ready for one: after a 429 the rows stay unsynced and are sent later.
- To undo a bad deploy, use Instant Rollback in the Vercel dashboard. On the Hobby plan it only goes
  back to the previous production deployment, and it does not undo a database migration.
- After a rollback, Vercel stops giving the production domain to new deployments, so the fixed
  `npx vercel --prod` may not go live by itself. Undo the rollback in the dashboard, or run
  `npx vercel promote <url>` with the fixed deployment's URL, then check that the live API has the fix.

## Before merging the release PR

- `npx jest` all pass, `npx tsc --noEmit` 0 errors.
- After a change to Sentry or the Expo SDK, run the crash report check in `docs/sentry-setup.md`, section 5.
- Versions in `package.json`, `package-lock.json` and `app.json` match, and `CHANGELOG.md` has the new section.
