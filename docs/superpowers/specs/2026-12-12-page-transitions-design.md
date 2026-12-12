# Smoother page transitions

## Intent

Moving between pages (Home, Calendar, Reports, Settings and their sub-pages) should feel smooth and clean, not like a jump. Today every page change is a 120 ms fade.

## Approaches

| Option | Trade-off | Decision |
|---|---|---|
| A. Directional glide on the current tab navigator | Config only, no new library, tab bar stays | **Chosen** |
| B. Native stacks for sub-pages | Real push and back gesture, but restructures routing | Rejected: regression risk |
| C. Swipeable tabs with a pager | Finger-following, but new native library and gesture clashes | Rejected |

## Design

Chosen by Dhyan: approach A, a subtle shift with fade, and the three extras below. The numbers are proposals, to be tuned on device.

1. **Page transition.** The new page drifts about 30 px while fading, over `MOTION.base` (200 ms) with the Midnight easing. It comes from the right going forward and from the left going back, following tab route order, so sub-pages enter from the right. With reduce motion on, there is no animation.
2. **No tab-switch hitch.** `freezeOnBlur` is turned off for the four main tabs, so they do not re-render mid-transition. Sub-pages keep it. Cost: hidden main tabs re-render after writes.
3. **Tab pill motion.** The highlight behind the active tab icon fades and widens in (Reanimated, `MOTION.base`).
4. **Content entrance.** On each visit to a main tab, its main blocks rise about 12 px in a short stagger (40 ms apart, at most 3 steps). Movement only, no opacity, so nothing is ever blank. Off with reduce motion.

## Constraints

- Only tokens from `src/ui/motion.ts`.
- The tab navigator animates with React Native's `Animated` on the native driver. This is navigator configuration and the one exception to the "Reanimated only" rule; our own animations use Reanimated.
- No new dependencies.

## Non-goals

Swipe between tabs, swipe actions on entries, changes to routing, changes to the onboarding transition.

## Verification

Jest test for the interpolator (direction, distance) and `tsc`. On a device: each tab pair, each sub-page and back, the hardware back button, reduce motion, and a month with many entries.
