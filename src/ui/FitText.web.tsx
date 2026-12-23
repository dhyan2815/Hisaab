import { useLayoutEffect, useRef } from 'react';
import { Text, type TextProps } from 'react-native';
import { useTheme } from 'react-native-paper';

/**
 * FitText for the web preview: react-native-web ignores adjustsFontSizeToFit, so measure and shrink here.
 * Texts that change together are all measured before any of them shrinks, as native layout does: a box sized
 * by its text would otherwise move while its neighbours are still being measured.
 */
const queue = new Set<HTMLElement>();
/** What a shrunk text had inline before, and what we set over it. */
const shrunk = new WeakMap<HTMLElement, { own: string; set: string }>();

function restore(el: HTMLElement) {
  const s = shrunk.get(el);
  if (!s) return;
  // Unless React has written a new size over ours since.
  if (el.style.fontSize === s.set) el.style.fontSize = s.own;
  el.style.minWidth = '';
  shrunk.delete(el);
}

function flush() {
  const els = [...queue];
  queue.clear();
  els.forEach(restore);
  const sizes = els.map((el) => {
    const text = document.createRange(); // the full text width, to the sub-pixel, even while it is clipped
    text.selectNodeContents(el);
    return { have: el.getBoundingClientRect().width, need: text.getBoundingClientRect().width, px: parseFloat(getComputedStyle(el).fontSize) };
  });
  els.forEach((el, i) => {
    const { have, need, px } = sizes[i];
    if (!have) return;
    el.dataset.fitted = '1';
    if (need <= have + 0.1) return;
    // min-width, because react-native-web caps a Text at max-width: 100% of its (now narrower) box.
    el.style.minWidth = `${have}px`;
    const own = el.style.fontSize;
    el.style.fontSize = `${Math.floor((px * (have - 0.5) * 10) / need) / 10}px`;
    shrunk.set(el, { own, set: el.style.fontSize });
  });
}

function fitSoon(el: HTMLElement) {
  if (!queue.size) queueMicrotask(flush); // after this commit's effects, before the next paint
  queue.add(el);
}

export function FitText({ style, ...props }: TextProps) {
  // RN's Text, styled as Paper's would be: Paper's ref doesn't reach the DOM node.
  const { fonts, colors } = useTheme();
  const ref = useRef<any>(null);
  useLayoutEffect(() => {
    const el: HTMLElement | null = ref.current;
    if (!el) return;
    delete el.dataset.fitted;
    fitSoon(el);
    const refit = () => fitSoon(el);
    // A hidden screen is zero wide, so fit once it shows.
    const watch = new ResizeObserver(() => { if (!el.dataset.fitted && el.clientWidth) refit(); });
    watch.observe(el);
    window.addEventListener('resize', refit);
    return () => {
      watch.disconnect();
      window.removeEventListener('resize', refit);
      queue.delete(el);
    };
  });
  return <Text ref={ref} numberOfLines={1} {...props} style={[{ textAlign: 'left' }, fonts.default, { color: colors.onSurface }, style]} />;
}
