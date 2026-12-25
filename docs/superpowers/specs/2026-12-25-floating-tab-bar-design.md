# Issue 102: floating tab bar and Balance pocket

Status: approved by Dhyan on 25 Dec 2026.

## Why
The bottom bar and the Balance card look standard. Both should feel made for Hisaab, without adding steps or numbers.

## Decided (25 Dec 2026, in the visual companion)
1. Add sits in the center of the bar.
2. The small bar shows all four icons, without labels.
3. The page title stays flat, 22 dp.
4. The graph under Balance is removed. The card becomes a stitched pocket with banknote engraving and cut top corners (shape 12).

Dropped: hold for shortcuts.

## What gets built
**Bar.** A custom bar through the `tabBar` prop: a solid pill, 16 dp from the sides, 12 dp above the system bar. 66 dp high, 52 dp when small. Round Add between Calendar and Reports, on every page that shows the bar. On a day's page it pre-fills that date.
- The Add pill goes from Home, Calendar and Day. "New" on Categories and Payment modes stays, moved up to clear the bar.
- It keeps what the navigator's bar did: hides with the keyboard, highlights the owner tab on sub-pages, reads selected state to TalkBack.

**Shrink.** Small after scrolling down 10 dp; full after scrolling up 10 dp, at the top, or on a tab change. Never on pages that scroll less than about 140 dp. A pure function decides, a Reanimated shared value moves it, `base` 200 ms. No screen options change, so page transitions do not restart.

**Icons.** One movement when a tab opens, `slow` 300 ms: Home lifts, Calendar tilts, Reports turns, Settings rotates.

**Spacing.** One shared value for the space the bar needs replaces today's separate numbers on every tab and sub-page, Search's totals bar and the Undo message.

**Balance pocket.** Drawn with `react-native-svg` (already installed), 80 dp high instead of 106, growing with the system font. The Cash card reaches further under it so the cut corners show Cash, not the page. With Cash/Online off, it keeps plain round corners. When the balance changes, a soft light crosses once.
- The graph's code goes too: `TrendLine`, `balanceTrend` and `useLiveDaySums`, which only Home uses. The query `entryDaySums` stays, because the notification nudges use it.

**Reduce motion:** no shrink, no icon movement, no light.

**Docs:** `docs/Hisaab.md` 4.1 and `CHANGELOG.md`.

## Approaches
- **Custom bar through `tabBar` (picked).** Keeps routing, history and page transitions.
- Restyle the default bar: cannot place Add in the center or shrink smoothly without changing options, which restarts transitions.
- Draw the bar outside the navigator: would need its own tab state and back handling.

## Not included
Routing changes, new libraries, blur, collapsing titles, hold for shortcuts.

## Checks
- Unit tests: shrink rule, bar spacing, pocket outline. Component tests: tabs, Add with the day's date, owner tab, Home without the graph.
- `npx jest` and `npx tsc --noEmit` clean.
- On a phone, by Dhyan: gesture and 3-button navigation, light and dark, both languages, large font, reduce motion, smooth scrolling, TalkBack.
