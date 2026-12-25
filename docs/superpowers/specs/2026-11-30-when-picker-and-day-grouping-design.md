# When picker and same-day category grouping — design

Date: 2026-11-30 · Status: awaiting approval · Mockups: `.superpowers/mockups/` (`when-picker.html`, `grouping.html`, variant A)

## 1. When picker

### Why
The Add sheet's **When** opens two stock Material popups (react-native-paper-dates): a calendar, then a separate clock. They don't look like Midnight Ledger. They're also slow when you log something that happened earlier, like lunch at 12:10 entered at 1:40, because you have to dial the exact time on a clock face.

### Goals
- One themed dialog with **Date** and **Time** tabs, as in the approved mockup.
- Fast past times: offset chips and an exact time you type.
- No future times when logging.
- The same dialog replaces **every** date and time picker in the app.

### Non-goals and anti-goals
- No future-dated entries or "planned" payments.
- Don't add a second component kit. Build it on Paper `Portal` + `Dialog`, styled from the theme.
- Don't slow the Add sheet. The dialog mounts only while it's open.

### Behaviour (approved mockup)
- **Header:** the full picked value ("Sun, 29 Nov · 1:40 PM") plus how long ago it was ("now", "45 min ago", "2 h ago", "3 days ago").
- **Tabs:** a `Date | Time` segmented control. The indicator slides over `MOTION.base`. The tab content slides 24 dp and cross-fades over `base`.
- **Date tab:**
  - Day chips: Today, Yesterday, then the 5 earlier day names.
  - Below them, a month grid. Today is ringed, the picked day is filled, and future days are struck through and can't be tapped. "Next month" is disabled on the current month.
  - Picking a day keeps the picked time, pulls it back to now if that would be in the future, and moves to the Time tab after `MOTION.fast`.
- **Time tab:**
  - Offset chips `Now`, `−15 min`, `−30 min`, `−1 h`, `−2 h` always count back **from now**. This decision was confirmed.
  - Meal chips `Morning 9 AM`, `Lunch 1 PM`, `Dinner 8 PM` keep the picked day.
  - The exact time is an hour field, a minute field and an AM/PM toggle, all using the number keyboard. Focus jumps to minutes after a two-digit hour, or after a single digit from 2 to 9.
  - Any future result shakes the clock row, shows "Can't be later than now" and disables **Set**.
- **Open:** the scrim fades in over `base`. The dialog scales from 0.94 to 1 and rises 4% over `slow`.
- **Close:** the dialog fades out over `base`.
- **Set:** a `light` haptic, and the trigger's value flashes the primary colour once.
- **Reduce motion:** no animation; every change is instant.
- **IST:** all dates and times are IST via `src/lib/dates`, whatever timezone the device is set to (Review focus 1).

### Modes, one component
| Use | Mode | Tabs | Future | Chips |
|---|---|---|---|---|
| Add sheet When, Move money When | `datetime` | Date + Time | blocked | days + offsets + meals |
| Balance "Counting from" (onboarding, settings, Cash & Online setup), export range, search filter range | `date` | Date only, no segmented control | blocked | days |
| Daily reminder time (settings, onboarding) | `time` | Time only | allowed (it's a time of day) | none |

**My call:** when editing a row whose stored time is already in the future (from before this rule existed), the limit is the later of now and that stored time. The entry can then be re-saved without being forced to change.

### Approaches considered
- **Re-theme react-native-paper-dates:** it can't do the chips, the typed time or blocked future days. Rejected.
- **Own dialog (chosen):** a `WhenPicker` component on Paper `Dialog` with Reanimated. `DateTimeButton`, `IstDatePicker` and `IstTimePicker` callers move to it. Remove `react-native-paper-dates` once nothing uses it. Its `picker.*` i18n keys go too, except the ones the new dialog reuses.

### Builder notes
- Keep the date and time maths pure and testable in `src/domain/when.ts`: offsets, meal times, the future limit, the "ago" label and the day-chip list. The tests cover 23:50 IST with the device clock on UTC, offsets that cross midnight, and the future limit.
- Every string goes through `t()`, in both `en` and `gu`.

## 2. Same-day category grouping (Inline accordion, variant A)

### Why
On a busy day the list repeats the same category (chai, lunch, snacks). You want to see a day's spend per category at a glance. Tapping an entry must still open Edit.

### Goals
- Within one day, **2 or more entries with the same category and type** become one group row.
- Groups start **collapsed**.
- **Tap the group:** it expands or collapses in place.
- **Tap an entry, inside or outside a group:** it opens Edit, exactly as today.
- Applies to **Home** and **Day detail**. Search and filter results stay flat.

### Non-goals and anti-goals
- Never mix income with expense, and never group across days.
- Transfers are never grouped.
- Day header totals don't change.
- No new gesture: no long-press and no swipe.

### Behaviour
- **Group row:**
  - Category icon with a count badge.
  - "Food · 3 entries".
  - A second line listing the members' notes, or their times when they have no notes, cut to one line.
  - The subtotal in the expense or income colour.
  - A chevron that rotates 180° over `MOTION.base`.
  - A `selection` haptic on tap.
- **Position:** a group sits where its newest member would be. Members stay newest first.
- **Expanded members:** normal `EntryRow`s, indented, joined to the group's icon by git-graph connectors (#111): a 2 dp grey line runs down from the icon, a rounded branch leads into each entry's icon, and the line ends at the last entry. They fade and slide in over `base` and fade out over `fast`. The list reflows with Reanimated layout transitions, not core `Animated`.
- **Accessibility:** the group has `role=button` and `accessibilityState.expanded`, with a label like "Food, 3 entries, minus ₹420, collapsed".
- **Expanded state:** held per screen as a set of keys `date:type:categoryId`. It resets when you leave the screen.
- **Shrinking groups:** if deleting leaves one entry, it shows as a plain row. With zero entries the group disappears.
- **Home Today filter (In or Out):** grouping still applies to the filtered rows.
- **Day detail:** the same rows without day headers.

### Approaches considered
- **A · Inline accordion (chosen):** one tap, with clearly separate tap targets for the group and its entries.
- **B · Stacked deck:** heavier on screen, with cards inside cards.
- **C · Long-press sheet:** the gesture is hidden from most people.

### Builder notes
- Pure function `groupRows(rows, expanded)` in `src/domain/home.ts`. It turns `dayRows()` output into `day | entry | group | member | transfer` rows for FlashList, keyed `g:${key}` and `m:${id}`.
- Tests cover:
  - the 2+ threshold
  - type separation
  - day separation
  - transfers staying in place
  - collapsed vs expanded output
  - a group shrinking to one entry
- New `GroupRow`, wrapped in `React.memo`.
- `getItemType` gains `group` and `member`.
- Totals use integer rupees only.

## Out of scope
Swipe actions, grouping in Search, and remembering expanded groups across app restarts.
