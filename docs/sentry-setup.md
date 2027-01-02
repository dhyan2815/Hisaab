# Crash reporting with Sentry: end-to-end guide

Status: app changes made (project `dps-org/hisaab`); the auth token is set in the EAS `production` environment; run the checks in section 5 on the 1.5.0 build. Written 2 Jan 2027 against `DEV` @ `ffb98d6` (app 1.4.5, Expo 58.1.5, React Native 0.88.2).

## 1. Scope

**In:** JavaScript errors and native Android crashes, with readable stack traces.

**Out:** usage analytics, session replay, performance tracing, profiling, logs, screenshots, the Vercel API, iOS (parked).

## 2. How it works

```
App crashes or throws
  -> SDK builds a report (stack trace, phone model, Android version, app version, random install ID)
  -> our scrubber removes database values (JavaScript errors only)
  -> stored on the phone if it cannot be sent, sent later (last 30 reports kept)
  -> Sentry (EU) -> email to you
```

The build uploads source maps to Sentry, so a trace shows real file names and line numbers.

This is a second outbound destination besides `/api`. It never blocks rendering, and the app works the same without it.

## 3. What you do (about once)

1. Sign up at [sentry.io](https://sentry.io). Under **Data Storage Location** pick **EU**. It cannot be changed later; switching means a new organization.
2. Create a project, platform **React Native**. Note three values:
   - Organization slug
   - Project slug
   - DSN (Project Settings -> Client Keys). Public, safe to commit.
3. Create an Organization Auth Token (Settings -> Auth Tokens). **Secret.** Do not paste it in a chat, a commit or `eas.json`.
4. Give it to EAS yourself:

   ```sh
   npx eas-cli env:set --name SENTRY_AUTH_TOKEN --value <token> \
     --environment production --environment preview --visibility sensitive
   ```

5. In Sentry, Project Settings -> Security & Privacy -> Data Scrubbing: turn on the option that stops IP addresses being stored. Sentry may still derive a rough location from the IP.
6. Alerts: keep the default "email me on a new issue".

Free Developer plan: 1 user, 5,000 errors a month, 30 days of history.

## 4. App changes (one PR to `DEV`)

Branch from the latest `DEV`, for example `feat/sentry`.

### 4.1 Install

```sh
npx expo install @sentry/react-native
```

Do **not** run `sentry wizard`: its sample config turns on PII, session replay and tracing.

### 4.2 `app.json`

Add to `expo.plugins`:

```json
["@sentry/react-native/expo", { "url": "https://sentry.io/", "organization": "<org-slug>", "project": "<project-slug>" }]
```

### 4.3 `metro.config.js`

Change only the first lines. Keep the `sql`, `wasm`, font-stub and web-header settings below them.

```js
const { getSentryExpoConfig } = require('@sentry/react-native/metro');

const config = getSentryExpoConfig(__dirname);
```

### 4.4 `src/lib/crash.ts` (new)

Drizzle's query errors put the bound values in the message (`Failed query: ...\nparams: ...`), so a failed save would send the note and the amount. The scrubber removes them.

```ts
import * as Sentry from '@sentry/react-native';

/** Drizzle's "Failed query" message carries the bound values: notes, amounts, names. */
export function scrubMessage(message: string): string {
  return message.startsWith('Failed query:') ? 'Failed query' : message;
}

export function scrubEvent<T extends Sentry.ErrorEvent>(event: T): T {
  if (event.message) event.message = scrubMessage(event.message);
  for (const e of event.exception?.values ?? []) {
    if (e.value) e.value = scrubMessage(e.value);
  }
  delete event.extra;
  return event;
}

export function initCrashReporting() {
  const dsn = process.env.EXPO_PUBLIC_SENTRY_DSN;
  if (!dsn) return; // dev, Jest, agent testers: off
  Sentry.init({
    dsn,
    sendDefaultPii: false,
    // Breadcrumbs can carry console text and on-screen labels (amounts), and native ones skip beforeSend.
    maxBreadcrumbs: 0,
    beforeSend: scrubEvent,
  });
}
```

### 4.5 `tests/lib/crash.test.ts` (new, write it first)

```ts
import { scrubEvent } from '../../src/lib/crash';

test('database values never leave the phone', () => {
  const event = scrubEvent({
    type: undefined,
    exception: { values: [{ value: 'Failed query: insert into entries\nparams: 500,chai' }] },
    extra: { note: 'chai' },
  });
  expect(JSON.stringify(event)).not.toMatch(/chai|500/);
});
```

### 4.6 `app/_layout.tsx`

1. Below the existing first two imports:

   ```ts
   import * as Sentry from '@sentry/react-native';
   import { initCrashReporting } from '../src/lib/crash';

   initCrashReporting();
   ```

2. Change `export default function RootLayout()` to `function RootLayout()`, and add at the end of the file:

   ```ts
   export default Sentry.wrap(RootLayout);
   ```

3. The file re-exports Expo Router's `ErrorBoundary`, which catches render errors before Sentry sees them. Replace `export { ErrorBoundary } from 'expo-router';` with:

   ```tsx
   import { ErrorBoundary as RouterErrorBoundary, type ErrorBoundaryProps } from 'expo-router';

   export function ErrorBoundary(props: ErrorBoundaryProps) {
     useEffect(() => {
       Sentry.captureException(props.error);
     }, [props.error]);
     return <RouterErrorBoundary {...props} />;
   }
   ```

Errors the app already catches and logs with `console.warn` (sync, widget, notifications) are **not** reported. Add `Sentry.captureException(e)` to one of those only if you need to see it.

### 4.7 `eas.json`

Add the DSN to `preview` and `production` only, not to `base`, so the dev client stays off. `production-apk` inherits from `production`.

```json
"preview": {
  "environment": "preview",
  "env": { "EXPO_PUBLIC_SENTRY_DSN": "<dsn>", "ORG_GRADLE_PROJECT_reactNativeArchitectures": "armeabi-v7a,arm64-v8a" }
},
"production": {
  "environment": "production",
  "env": { "EXPO_PUBLIC_SENTRY_DSN": "<dsn>" }
}
```

(Keep the other keys of each profile.) `environment` makes sure the build gets the token from step 3.4.

### 4.8 `.github/workflows/agent-testers.yml`

These release builds have no token. Add to the env of the **Build the APK** step and the iOS **Build the app** step:

```yaml
SENTRY_DISABLE_AUTO_UPLOAD: 'true'
```

No DSN is set there, so testers send nothing. `ci.yml` needs no change.

The same variable is needed for a local release build without a token.

### 4.9 Documents

- `CLAUDE.md`, Global constraints, **Backend** line: add "Exception: crash reports go to Sentry (EU) through `src/lib/crash.ts`, with no amounts, notes or names."
- `docs/Hisaab.md`: one line saying the app sends crash reports.
- `CHANGELOG.md`, under `[Unreleased]`: "Crash reports are sent to help fix bugs. They hold no amounts or notes."
- `docs/RELEASE.md`: add the check in section 5.

## 5. Verify before release

1. `npx jest` passes, `npx tsc --noEmit` shows 0 errors.
2. Add this temporarily after `initCrashReporting()`, and do not commit it:

   ```ts
   setTimeout(() => Sentry.captureException(new Error('Failed query: test\nparams: 500,chai')), 5000);
   setTimeout(() => Sentry.nativeCrash(), 15000);
   ```

3. `npx eas-cli build -p android --profile preview`, install the APK, open it and wait for the crash. Then **remove the two lines**, reopen and build again.
4. In Sentry, check:
   - [ ] Both issues appear (reopen the app once after the crash)
   - [ ] The JavaScript trace shows real file names and line numbers
   - [ ] The message reads `Failed query`, with no `chai` or `500`
   - [ ] No IP address, email or name, and no breadcrumbs
5. Airplane mode: trigger the error, reconnect, reopen, and check that it arrives.
6. `npm run web` still loads.

Expo 58 is not named as supported in Sentry's docs (they say SDK 50 or newer), so this preview build is the real compatibility test. If it fails, stop before merging.

## 6. With releases and deployment

| Step | Change |
|---|---|
| Work branch -> `DEV` -> `main` | None |
| Version bump | None. Sentry groups reports by app version and version code |
| EAS build | Needs a new native build. #128 already does, so both can ship together |
| Source maps | Uploaded during the EAS build |
| Vercel server deploy, Neon migrations | None |
| After release | Watch Sentry for a few days for new issues on the new version |

A future `eas update` (not used today) would need its source maps uploaded by hand.

## 7. Telling users

Send this to the people who use the APK, and put it in the privacy policy before any Play Store release (which also needs the Data safety form):

> If Hisaab crashes, it sends a report to Sentry (stored in the EU) with the error, your phone model, Android version, app version and a random install ID. It does not include your amounts, notes, name or email.

Sentry also counts app launches by default, to show the share of crash-free sessions. Set `enableAutoSessionTracking: false` in `Sentry.init` to turn that off.

## 8. Turning it off

- Remove `EXPO_PUBLIC_SENTRY_DSN` from `eas.json` and build again. Installed apps keep reporting until they update.
- To stop at once: disable the DSN in Sentry (Project Settings -> Client Keys).

## 9. Still open

The Android 16 emulator crash does not need Sentry. Read the logcat in the [tester run](https://github.com/dhyan2815/Hisaab/actions/runs/52464618052) first; reports are kept for 14 days from 29 Dec 2026, so before 12 Jan 2027.

## Sources

- [Expo: using Sentry](https://docs.expo.dev/guides/using-sentry/)
- [Sentry: Expo guide](https://docs.sentry.io/platforms/react-native/guides/expo/)
- [Sentry: source maps](https://docs.sentry.io/platforms/react-native/sourcemaps/)
- [Sentry: sensitive data](https://docs.sentry.io/platforms/react-native/data-management/sensitive-data/)
- [Sentry: data storage location](https://docs.sentry.io/organization/data-storage-location/)
- [Sentry: pricing](https://sentry.io/pricing/)
