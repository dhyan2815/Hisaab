# Plan: themed When picker + same-day category grouping

Branch: `feat/when-picker-grouping` · Design: `docs/superpowers/specs/2026-11-30-when-picker-and-day-grouping-design.md`

The work runs in two parts. Each part ends in a working app, with `npx jest` green and `npx tsc --noEmit` at 0 errors. Each task gets one Conventional Commit and is pushed. The PR to `main` comes at the end, and you merge it.

---

## Part 1: When picker

### Task 1: Pure date/time logic (`src/domain/when.ts`) and tests
Everything is in IST, and the functions take `now` as an argument so the tests are deterministic. Functions:
- `latestAllowed(now, initial?)`: the later of `now` and `initial`. This is the limit for old entries that are already future-dated.
- `offsetFromNow(now, minutes)`: offset chips. They always count back from now.
- `atTimeOnDay(picked, 'HH:mm')`: meal chips. They keep the picked IST day.
- `withDay(picked, ymd, max)` and `withTime(picked, h12, min, pm, max)`: these keep the other half of the date-time. They return the new value and a `future` flag. Picking a day pulls a future time back to the limit.
- `dayChips(today)`: the last 7 IST days, as `{ ymd, kind: 'today' | 'yesterday' | weekday }`.
- `monthCells(month, today, max)`: the grid cells, each `{ ymd | null, isToday, disabled }`, with weeks starting on Monday like Calendar.
- `agoLabel(now, value)`: returns `{ key, count }`, which goes to `t()` for "now", "N min ago", "N h ago" or "N days ago".

Tests cover:
- 23:50 IST with the device clock on UTC, for Review focus 1
- an offset that crosses IST midnight
- a meal chip that lands in the future
- future days disabled in the grid, and the next-month limit
- a stored future value staying selectable
- leap year and month length

### Task 2: `WhenPicker` dialog (`src/components/WhenPicker.tsx`)
Props: `{ visible, mode: 'datetime' | 'date' | 'time', value: Date, max?: Date, onConfirm(Date), onDismiss }`. Leaving out `max` means no limit, which is what time-only mode uses.

Built from Paper `Portal` + `Dialog` with the theme tokens.
- **Header:** the picked value plus the "ago" text. Time-only mode shows just the time.
- **Segmented control:** shown only in `datetime` mode. The indicator is a Reanimated `translateX` over `MOTION.base` with `EASE`.
- **Tab change:** content slides 24 dp and cross-fades over `base`. Picking a day moves to the Time tab after `MOTION.fast`.
- **Date tab:**
  - Day chips use the existing `Pill`.
  - A month header with previous and next. Next is disabled when that month is past the limit.
  - The 7-column grid. Today is ringed, the picked day is filled, and disabled days are muted, struck through and not pressable.
- **Time tab:**
  - Offset and meal chips. These are hidden in time-only mode.
  - Hour and minute `TextInput`s with the `number-pad` keyboard. The hour moves focus to minutes after two digits, or one digit from 2 to 9.
  - An AM/PM toggle.
  - A future result shakes the row with `withSequence`, shows the error text, and disables Set.
- **Open and close:**
  - Open: scale 0.94→1 with a 4% rise over `slow`, and the scrim fades over `base`.
  - Close: fades out over `base`.
  - Reduce motion: everything is instant.
- **Set:** a `light` haptic via `src/ui/haptics.ts`.
- **Strings:** all go through `t()`, as a new `when.*` block in `en.json` and `gu.json`. The i18n parity test covers it.

### Task 3: Move every caller onto `WhenPicker`
- **`DateTimeButton`:** now renders `WhenPicker`. New props `mode: 'datetime' | 'date' | 'time'` and `max?`. Callers that set `datetime` get one dialog, not the date-then-time chain. The trigger flashes primary on Set (an animated text colour over `base`).
- **Add sheet:** When uses `mode="datetime"`, with `max = latestAllowed(now, initial.occurredAt)`. Remove the separate `IstTimePicker`, the `picker` state and `pickedTime`.
- **Move money:** the same, with `max` taken from the transfer's stored time.
- **Date only:** `BalanceForm` (Counting from, in onboarding, settings and Cash & Online setup) and the export From/To use `mode="date"`, with `max = now`.
- **`FilterSheet`:** uses `WhenPicker mode="date"` directly, replacing `IstDatePicker`.
- **Reminder time:** settings and onboarding use `mode="time"`, with no `max`.
- Delete `src/components/IstPickers.tsx`. Remove `react-native-paper-dates` from `package.json`, along with the `picker.*` i18n keys nothing uses any more. Confirm with a search that nothing still imports either.

### Task 4: Check Part 1
- `npx jest` and `npx tsc --noEmit`.
- On the device, using a dev build (`npx expo run:android`):
  - Add: When → Yesterday → Lunch 1 PM → Set.
  - Type `11:59 PM` today and check it's blocked.
  - Edit an old entry.
  - Move money.
  - Balance start date.
  - Export range.
  - Search filter.
  - Reminder time.
  - Turn on reduce motion.

---

## Part 2: Same-day category grouping (accordion)

### Task 5: `groupRows()` in `src/domain/home.ts`, with tests
`groupRows(rows: DayRow[], expanded: ReadonlySet<string>): ListRow[]`, where `ListRow` is one of:
- `day`, `entry` and `transfer`, unchanged
- `{ kind: 'group'; key; date; type; categoryId; count; totalRupees; entries }`
- `{ kind: 'member'; entry; key }`

Rules:
- In each day, entries with the same `type` and `categoryId`, two or more of them, form one group. The group's key is `${date}:${type}:${categoryId}`.
- The group sits where its newest member was.
- Expanded groups are followed by their `member` rows, newest first.
- Transfers and single entries stay where they are.
- Day `net` doesn't change.
- `totalRupees` uses integer sums only.

Tests cover:
- the 2+ threshold
- income and expense with the same category kept apart
- the same category on two days kept apart
- transfers left between entries
- collapsed vs expanded output
- a group of 2 that loses one entry becoming a plain row
- the output order is stable

### Task 6: `GroupRow` component (`src/components/GroupRow.tsx`)
A `React.memo` row with these parts:
- **Icon:** the category avatar (the same colours as `EntryRow`) with a count badge.
- **Title and second line:** "Food · 3 entries", via `t('home.groupTitle', { name, count })`. The second line lists the members' notes, or their times when they have no notes, on one line.
- **Subtotal:** with a sign, in the expense or income colour.
- **Chevron:** rotates 180° when expanded, a Reanimated rotation over `base`.
- **On tap:** a `selection` haptic, then `onToggle(key)`.
- **Accessibility:** role button, `accessibilityState={{ expanded }}`, and a label with the name, count, signed amount and state, all through `t()`.

Member rows reuse `EntryRow` inside an indented wrapper with a 2 dp rail. Add a small `indent` prop if a wrapper alone can't do it.

### Task 7: Wire it into Home and Day detail
- **Expanded state:** `useState<Set<string>>` with a stable `toggle` (`useCallback`). Rows come from `useMemo(() => groupRows(dayRows(...), expanded))`.
- **FlashList:** `getItemType` handles `group` and `member`. `keyExtractor` uses `g:${key}` and `m:${id}`.
- **Animation:** members enter with `FadeIn` and a small slide over `base`, and exit with `FadeOut` over `fast`. Rows reflow with `LinearTransition` over `base`, all Reanimated. Reduce motion turns them off.
- **Taps:** tapping a member or a single entry still calls `onPress` → `openAddSheet(editInitial(e))`.
- **Day detail:** the same, applied to its rows without day headers.
- **Home Today filter:** stays applied, and grouping works on the filtered rows.

### Task 8: Check Part 2, then open the PR
- `npx jest` and `npx tsc --noEmit`.
- On the device:
  - Three Food expenses today show as one collapsed group with ₹ total.
  - Tap to expand and collapse.
  - Tap a member to open Edit, change the category, and see it leave the group.
  - Delete down to one entry and see it become a plain row.
  - Mix income and expense.
  - Check Day detail.
  - Turn on TalkBack and check the label.
- `gh pr create --base main --head feat/when-picker-grouping`, then stop for your merge.

---

## Not in this plan
- Grouping in Search.
- Keeping groups expanded after an app restart.
- Any change to the server or sync: this is UI only, with no schema change.

## Release note
The installed APK (EAS production-apk build #5, 30 Nov 00:17 IST) already has `f3e9635`: whole rupees, the keypad, the Cash & Online prompt and the budget card removal. It has **none** of this plan's work, and the app has no OTA updates (`expo-updates` isn't installed). To get these changes on your phone after the merge, you need a new `eas build -p android --profile production-apk`.
