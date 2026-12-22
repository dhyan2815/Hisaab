# Wallet balance card (saved idea)

**Status, 22 Dec 2026:** favourite of the three designs in the last round, saved for later. Not final, not approved, not built. The app still has the indigo card from PR #89.

![Wallet card at rest and with Cash raised, dark and light](wallet-card.png)

**Try it:** open `wallet-card.html` in a browser (download it first if you are on GitHub). It is one file and works offline. The buttons at the top change the amounts, language and text size. All amounts are made up.

## The idea

- Cash and Online are two lighter cards tucked into a deep indigo wallet that shows the total balance.
- Tapping one slides it up to show its all-time In and Out. The entry list and Today totals filter to it. Tapping it again goes back to all.
- The cards replace the All / Cash / Online bar, so the card and filter together are 76 px shorter than the current ones.
- Three amounts show at first instead of seven.

| Part | Dark theme | Light theme |
|---|---|---|
| Wallet | `#1B2050`, `#2A3180` glow at the top right | `#101C8C`, `#1F2DB4` glow |
| Online card | `#8C9BFF` to `#A3AFFF`, text `#0A0D2E` | same |
| Cash card | `#C9D0FF` to `#E3E7FF`, text `#0A0D2E` | same |
| In / Out pills | `#1B2050` with `#3EE6A0` / `#FF8AA0` | same |

Slide: 300 ms with the app's standard easing (`MOTION.slow`, `EASE`), and no slide when reduce-motion is on. `expo-linear-gradient` is already installed.

## To decide before building

1. In and Out for each pot would show only after a tap. Issue #78 chose to keep them always visible.
2. The lighter cards sit above the indigo one, so it is less of a single background than first asked for.
3. A negative Cash or Online balance shows a minus sign in dark text, not red.
4. With Cash/Online tracking off, only the wallet with the total would show. The mockup does not include this.

## Picking it up again

Say "continue with the Wallet balance card in `docs/design/wallet-card`". Next steps: settle the points above, update `docs/superpowers/specs/2026-12-22-home-balance-card-design.md`, get it approved, then build.
