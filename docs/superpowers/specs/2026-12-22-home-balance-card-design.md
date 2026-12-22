# Home balance card

Date: 2026-12-22. Branch: `feat/home-balance-card` → `DEV`. Size: small change.

## Why

On Home, the balance, Cash and Online sit directly on the page background and do not read as one unit. They should share one background from the current palette that contrasts with the page, works in light and dark, and goes with the button colours (the indigo selected button and the Add pill).

## Design

- One card holds everything the balance block shows today: the BALANCE label, the total, and the Cash and Online rows. Content and order do not change. With Cash/Online tracking off, the card holds only the label and total. With balance off, there is no card.
- Card: radius `RADIUS.card` (20), padding 18, same side margins as the rest of Home.

| Role inside the card | Dark theme | Light theme |
|---|---|---|
| Background | `#1B2050` (`primaryContainer`) | `#101C8C` (`onPrimaryContainer`) |
| Amounts | `#F2F4F8` | same |
| Labels | `#C9D0FF` | same |
| Income | `#3EE6A0` | same |
| Expense | `#FF8AA0` (new) | same |

- Expense contrast on the card is 6.9 in dark and 6.0 in light; today's red would be 5.2 and 4.5. The soft red colours the arrow, the amount, the red part of the bar, and an overdrawn balance.
- The thin divider in the in/out bar takes the card colour, so it still looks like a gap.
- The ₹ in the big balance gets its own spacing (+2 instead of -1.8), so it never touches the first digit.
- A balance longer than ₹12,34,567 uses a smaller size (40 instead of 52) so it stays on one line, because the card padding leaves it less width. Large system fonts shrink it further on phones.

## Approaches

1. **Card with its own theme colours (chosen).** The card supplies its colours through a nested theme, so the amount, rows and bar pick them up without new colour props.
2. Pass card colours to each component as props. More code in three components for the same result.
3. Change the expense red for the whole app. Not needed: today's red reads well on the plain backgrounds.

Looks considered: A deep indigo (chosen), B action indigo with an inset panel, C the Add button's colour. Reds considered on A: A1 soft red (chosen), A2 pale rose, A3 warm coral.

## Not changing

The Out tile, entry list, calendar, reports and widget keep today's red. Balance calculations, the All / Cash / Online filter and all wording stay as they are.

## Checks

- Unit tests: the card colours in both themes; the ₹ spacing; the spoken label for a negative balance is unchanged.
- `npx jest` passes and `npx tsc --noEmit` shows 0 errors.
- By eye, light and dark: normal, overdrawn, very long balance, Cash/Online off, Gujarati.
