/**
 * Page breaks for the PDF statement. expo-print's Android WebView runs with JavaScript off, so nothing can
 * be measured there: heights are worked out here instead, always a little too tall, so a page can never overflow.
 */

/** A piece of a column that never splits. `keep`: this many items after it stay on its page. `rep`: shown again on top when the page breaks before it. */
export type Block = { html: string; h: number; keep?: number; rep?: { html: string; h: number } };

/** Widest letter of each kind in Inter Tight and Mukta Vaani, regular and bold, in em. */
const em = (ch: string) =>
  /[\s.,:;'|!iljI·]/.test(ch) ? 0.33
  : /[tfr()[\]/-]/.test(ch) ? 0.45
  : /[MWm@%w]/.test(ch) ? 1
  : /[A-Z0-9₹&#+=<>~_$?"*−–^]/.test(ch) ? 0.75
  : ch <= '\u024f' ? 0.65
  : /[\u0abe\u0abf\u0ac0\u0ac9\u0acb\u0acc]/.test(ch) ? 0.45 // Gujarati vowel signs that stand beside their letter
  : /\p{M}/u.test(ch) ? 0.1 // the rest sit above or below it
  : /[\u0a95-\u0ab9]/.test(ch) ? 0.92
  : 1.4;

/** At most this wide, in px. */
export const textWidth = (s: string, size: number) => [...s].reduce((w, ch) => w + em(ch), 0) * size;

/** At most this many lines when `s` wraps in `width` px. */
export function lineCount(s: string, size: number, width: number): number {
  const space = em(' ') * size;
  let lines = 1;
  let x = 0;
  for (const word of s.split(/\s+/)) {
    const w = textWidth(word, size);
    if (x && x + space + w <= width) {
      x += space + w;
      continue;
    }
    if (x) lines++;
    // A word wider than the line breaks anywhere; each broken line may lose one letter's width.
    const over = Math.ceil(w / Math.max(size, width - size * 1.4)) - 1;
    lines += w > width ? over : 0;
    x = w > width ? width : w;
  }
  return lines;
}

/**
 * Fills one column page by page. `first` / `next`: the height free on page 1 and on later pages. Returns the HTML of each page
 * and how much of the last one is used.
 */
export function paginate(blocks: Block[], first: number, next: number): { pages: string[]; used: number } {
  const pages = [''];
  let used = 0;
  blocks.forEach((b, i) => {
    const need = blocks.slice(i, i + 1 + (b.keep ?? 0)).reduce((h, x) => h + x.h, 0);
    if (used + need > (pages.length === 1 ? first : next) && used > 0) {
      pages.push(b.rep?.html ?? '');
      used = b.rep?.h ?? 0;
    }
    pages[pages.length - 1] += b.html;
    used += b.h;
  });
  return { pages, used };
}
