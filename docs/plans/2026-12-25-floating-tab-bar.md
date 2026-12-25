# Floating tab bar and Balance pocket: implementation plan (#102)

> Steps use checkboxes. Execute inline with superpowers:executing-plans.

**Goal:** a floating pill tab bar with Add in the center that shrinks on scroll, and a Balance pocket without the graph.

**Architecture:** a custom bar through the navigator's `tabBar` prop, floating over the pages. A small store outside React state decides when the bar is small, like `useFloatingTabs`; the bar animates one shared value. The pocket is one SVG drawn from a pure outline function.

**Tech stack:** Expo Router tabs, Reanimated, react-native-svg, all already installed.

**Spec:** `docs/superpowers/specs/2026-12-25-floating-tab-bar-design.md`

## Global constraints
- Motion tokens from `src/ui/motion.ts` only. Reduce motion: nothing moves.
- No new library, no new user-visible text, no screen options that change while scrolling.
- Bottom spacing goes through `useBottomInset()`.

## Review focus
1. Changing tab while the bar is small: full again, and the new page's own scroll position must not shrink it.
2. A list that gets shorter (filter, All / Cash / Online) or bounces at its end: the bar must not flicker.
3. The keyboard open: no bar over the keyboard, and Search keeps its totals visible.
4. A bad day link (`/day/abc`): Add opens with now, not an invalid date.
5. Largest amount and large system font in the pocket: the amount is never cut.

### Task 1: when the bar is small
**Files:** create `src/ui/barScroll.ts`, `tests/ui/barScroll.test.ts`.
**Produces:** `BAR`, `nextBar(bar, y, max)`, `barStore`, `useBarScroll(also?)`, `useTabBarSpace()`, `addDate(path)`.
- [ ] Tests: 10 dp down shrinks, 10 dp up or the top restores, pages under 140 dp never shrink, first event after a reset only sets the baseline, a bounce past the end is ignored, `addDate`.
- [ ] Implement, run, commit.

### Task 2: the bar
**Files:** create `src/ui/TabBar.tsx`, `tests/ui/tabBar.test.tsx`; modify `app/(tabs)/_layout.tsx`, `src/ui/TabPill.tsx`, `src/ui/AddFab.tsx`, every page in `app/(tabs)/`, `src/components/UndoSnackbar.tsx`, `src/components/DragList.tsx`.
**Consumes:** Task 1.
- [ ] Tests: four tabs and Add in order with their selected state; the owner tab on a sub-page; a press moves to the tab; Add passes the day's date; hidden with the keyboard open.
- [ ] Implement: 66 / 52 dp, 264 dp wide when small, Add 52 / 42 dp, labels fade, icons move once.
- [ ] Remove the Add pill from Home, Calendar and Day. Pad every list, "New", Search's totals, messages and the Undo bar with `useTabBarSpace()`.
- [ ] Run, commit.

### Task 3: the Balance pocket
**Files:** create `src/ui/pocketShape.ts`, `src/components/BalancePocket.tsx`, `tests/ui/pocketShape.test.ts`; modify `src/components/WalletCard.tsx`, `app/(tabs)/index.tsx`, `src/domain/balance.ts`, `src/state/DbProvider.tsx`, their tests; delete `src/components/charts/TrendLine.tsx`.
- [ ] Tests: the outline cuts 24 dp off both top corners, stays inside its box, and is round without pots; no `NaN` at any width; the light crosses only when the balance changes and never with reduce motion.
- [ ] Implement, run, commit.

### Task 4: docs and full check
**Files:** modify `docs/Hisaab.md` 4.1, `CHANGELOG.md`.
- [ ] `npx jest`, `npx tsc --noEmit`, then look at every page in the web preview, light and dark, `en` and `gu`.
- [ ] Commit, push, open a PR to `DEV`.
