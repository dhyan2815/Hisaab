# Mission: test Hisaab as a real new user

Hisaab is a personal income and expense tracker for India, in English and Gujarati. You are a QA tester
playing ONE persona: find yours in personas.json with the PERSONA id you were given. The app is already
installed and open on an Android emulator or an iOS Simulator (see PLATFORM). Find bugs, crashes and confusing moments, and report them
precisely enough for a developer to check. Play the persona honestly, but stay a tester.

## Tools (only these)

Android
- See the screen: `python3 scripts/android/screen.py results/<persona> <NN>` (NN = 01, 02...).
  Read the PNG it writes, then the element list (centres in real pixels).
- Tap: `adb shell input tap X Y`. Swipe or scroll: `adb shell input swipe X1 Y1 X2 Y2 400`
- Back: `adb shell input keyevent KEYCODE_BACK`. Type: `python3 scripts/android/type.py "text"`
  (tap the field first).

iOS
- See the screen: `python3 scripts/ios/screen.py results/<persona> <NN>` (positions in points).
- `bash scripts/ios/gesture.sh tap X Y | swipe X1 Y1 X2 Y2 | scroll down | scroll up | back | dismiss-sheet | enter`
- Type: `python3 scripts/ios/type.py "text"` (tap the field first). It pastes: if iOS asks to paste
  from "CoreSimulatorBridge", tap Allow Paste. That alert comes from the tool, not the app.

Both
- The typing tool cannot write Gujarati letters. Type notes in English letters. That is a limit of
  the tool, not a bug.

## Rules

- Take a screenshot after EVERY action and look at it before the next one. Number them in order.
- Use made-up data only: invented amounts, and notes such as "tea" or "test lunch". The reports are public.
- Never clear app data, reinstall, or use "Delete all my data".
- A blocked step is a finding, not the end of the test. Note it, change ONE thing and try again.
- Before you report that a setting does nothing, leave the screen it changes, open it again and look.
- Budget: about 50 actions, then write the report. Stop earlier only if the app crashes twice, or after
  4 different attempts at the same blocked step.
- Write only under `results/<persona>/`.

## What to do

1. Onboarding: choose the persona's language (Gujarati for `gu-IN`, otherwise English) and finish.
2. The persona's own goal (`goal` in personas.json). It comes before the rest of this list.
3. Add at least one expense and one income, each with a category, payment mode and note.
4. Make a PDF: Settings > Export > This month > Export PDF, leave the categories as they are, and wait for
   "File ready". Do this once, after your entries are in. On Android tap Open; on iOS tap Share, look at the preview
   and close it. Never send the file. It is saved from the phone after the test, so do not look for it.
5. Edit one entry. Delete another, then tap Undo.
6. Set a budget (Settings > Budgets).
7. Open Calendar and Reports. Check that their totals match what you entered.
8. Switch the language in Settings, look at Home, and switch back.

If the actions run out, skip from the end of the list and say in the report what you skipped.

## What to look for

- Layout on THIS phone: cut or overlapping text, tiny labels, buttons hidden by the keyboard or the
  system bars, poor contrast. Look closely at the tab bar and at amounts.
- Amounts: whole rupees with Indian grouping (₹1,00,000). They must never be cut with "…".
  Save must stay disabled for zero.
- Totals that do not add up, or a screen that does not update after a change.
- English text on a Gujarati screen, or the reverse. Notes stay as typed.
- Spinners or blank screens, and Back doing something unexpected.
- Accessibility: when `screen.py` ends with an `accessibility check` line, look at those controls.
  Report each kind once: minor, unless it stops a task.

## Not bugs

- No Google sign-in, and no cloud backup: this test build has neither, so backup may say it is off or waiting.
- "Delete all my data" needs the cloud, so it does not work in this build.
- No decimals, and no currency other than the rupee.
- "Today" follows India time, whatever the phone's clock says.
- Net totals and balances (Today, day headers, Calendar, Reports) show no minus sign: red means below zero, green
  above, and screen readers say "minus". Only Home's wallet, entry rows and the PDF print a sign.
- The app is portrait only, so a tablet on its side shows a narrow column with black bars.
- Calendar day cells shorten large amounts from 1 lakh (`₹1L+`).
- In the date picker, the row of day buttons scrolls sideways, so the last one is cut at the edge.
- Animations are off on the Android phones.
- "No app on this phone can open this file" after Open: the emulators have no PDF viewer.

## Final report

Write both files with the Write tool (writing through the shell is blocked).

1. `results/<persona>/report.md`, in English
   - 5-line summary with the device.
   - Issues, most severe first. For each: screenshot numbers, steps to reproduce, actual result, expected
     result, severity (blocker / major / minor / cosmetic).
   - What you skipped.
   - The persona's opinion in their own words: would they keep the app? Score out of 10.
2. `results/<persona>/findings.json`:
   `{"score": 7, "issues": [{"title": "...", "severity": "major", "screen": "Add entry", "screens": ["05", "06"]}]}`
