import { useEffect, useRef, useState, type ComponentRef, type Ref } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, TextInput, View, type AccessibilityActionEvent } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import { useDialogFrame } from '../ui/keyboard';
import { Button, Dialog, IconButton, Portal, Text, TouchableRipple } from 'react-native-paper';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import {
  agoLabel, atTimeOnDay, dayChips, isFuture, latestAllowed, monthCells, offsetFromNow, stepClock, withDay, withTime,
} from '../domain/when';
import { dayMonth, monthLabel } from '../i18n';
import { formatISTTime, nextMonth, prevMonth, toISTDate, toISTHourMinute, toISTMonth, weekdayKey, weekRows } from '../lib/dates';
import { useT } from '../theme/theme';
import { RADIUS } from '../theme/tokens';
import { haptic } from '../ui/haptics';
import { EASE, MOTION, useMotion } from '../ui/motion';
import { Pill } from '../ui/Pill';

export type WhenMode = 'datetime' | 'date' | 'time';
type Tab = 'date' | 'time';

const OFFSETS = [15, 30, 60, 120] as const;
const MEALS = [['morning', '09:00'], ['lunch', '13:00'], ['dinner', '20:00']] as const;
const WEEK = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const;
const SLIDE = 24;
const RISE = 16;
/** Vertical drag distance per clock step. */
const NOTCH = 16;

/**
 * The one date/time dialog (Midnight Ledger). IST throughout. `max` is the future limit; it is
 * never earlier than the moment the dialog opened, so a stale "now" from the caller can't block
 * the present minute. No `max` = no limit (time-only mode). `title` heads time-only mode.
 */
export function WhenPicker({ visible, mode, value, max, title, onConfirm, onDismiss }: {
  visible: boolean; mode: WhenMode; value: Date; max?: Date; title?: string; onConfirm: (d: Date) => void; onDismiss: () => void;
}) {
  const { colors } = useT();
  const frame = useDialogFrame(); // lift above the keyboard and cap the height (edge-to-edge)
  return (
    <Portal>
      <Dialog visible={visible} onDismiss={onDismiss} style={[styles.dialog, frame, { borderColor: colors.hairline, backgroundColor: colors.surface }]}>
        {/* Paper unmounts the body after the dialog hides, so every open starts fresh from `value`. */}
        <Body mode={mode} value={value} max={max} title={title} onConfirm={onConfirm} onDismiss={onDismiss} />
      </Dialog>
    </Portal>
  );
}

function Body({ mode, value, max, title, onConfirm, onDismiss }: {
  mode: WhenMode; value: Date; max?: Date; title?: string; onConfirm: (d: Date) => void; onDismiss: () => void;
}) {
  const { t } = useTranslation();
  const { colors, font } = useT();
  const { reduce, duration } = useMotion();
  const [now] = useState(() => new Date());
  const limit = max && latestAllowed(now, max);
  const limitYmd = limit && toISTDate(limit);
  const today = toISTDate(now);

  const [draft, setDraftState] = useState(value);
  const draftRef = useRef(value); // drag steps can land several per frame; read the latest, not the render's
  const setDraft = (d: Date) => { draftRef.current = d; setDraftState(d); };
  const [tab, setTab] = useState<Tab>(mode === 'time' ? 'time' : 'date');
  const [month, setMonth] = useState(() => toISTMonth(value));
  const [hh, setHh] = useState(() => h12Text(value));
  const [mm, setMm] = useState(() => toISTHourMinute(value).slice(3));
  const [pm, setPm] = useState(() => Number(toISTHourMinute(value).slice(0, 2)) >= 12);
  const minRef = useRef<ComponentRef<typeof TextInput>>(null);

  const h = Number(hh);
  const m = Number(mm);
  const timeValid = mode === 'date' || (hh !== '' && mm !== '' && h >= 1 && h <= 12 && m >= 0 && m <= 59);
  // Date-only callers keep their own time of day, so only the day is held to the limit.
  const future = mode === 'date' ? !!limitYmd && toISTDate(draft) > limitYmd : isFuture(draft, limit);

  /** Sets the draft and mirrors it into the typed clock. */
  const apply = (d: Date) => {
    setDraft(d);
    setHh(h12Text(d));
    setMm(toISTHourMinute(d).slice(3));
    setPm(Number(toISTHourMinute(d).slice(0, 2)) >= 12);
  };
  const typed = (nh: string, nm: string, npm: boolean) => {
    const a = Number(nh), b = Number(nm);
    if (nh !== '' && nm !== '' && a >= 1 && a <= 12 && b <= 59) setDraft(withTime(draft, a, b, npm, limit).value);
  };

  // Shake the clock row whenever the value becomes future.
  const shake = useSharedValue(0);
  const doShake = () => {
    if (reduce) return;
    const step = { duration: MOTION.fast / 3, easing: EASE };
    shake.value = withSequence(withTiming(-8, step), withTiming(8, step), withTiming(-4, step), withTiming(0, step));
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (future) doShake(); }, [future]);

  /** One drag/a11y step on a clock field. Stops at the future limit (one warning per drag). */
  const blocked = useRef(false);
  const step = (field: 'h' | 'm', delta: number) => {
    const d = draftRef.current;
    const [H, M] = toISTHourMinute(d).split(':').map(Number);
    const next = stepClock(field, H % 12 || 12, M, delta);
    const res = withTime(d, next.h12, next.min, H >= 12, limit);
    if (res.future) {
      if (!blocked.current) { blocked.current = true; haptic('warning'); doShake(); }
      return;
    }
    haptic('selection');
    apply(res.value);
  };
  const shakeStyle = useAnimatedStyle(() => ({ transform: [{ translateX: shake.value }] }));

  // Open: scale 0.94 → 1 with a small rise.
  const open = useSharedValue(reduce ? 1 : 0);
  useEffect(() => { open.value = withTiming(1, { duration: duration(MOTION.slow), easing: EASE }); }, [open, duration]);
  const openStyle = useAnimatedStyle(() => ({
    transform: [{ scale: 0.94 + 0.06 * open.value }, { translateY: (1 - open.value) * RISE }],
  }));

  // Tab content slides 24 dp and cross-fades.
  const slide = useSharedValue(0);
  const fade = useSharedValue(1);
  const go = (next: Tab) => {
    if (next === tab) return;
    setTab(next);
    if (reduce) return;
    slide.value = next === 'time' ? SLIDE : -SLIDE;
    fade.value = 0;
    slide.value = withTiming(0, { duration: MOTION.base, easing: EASE });
    fade.value = withTiming(1, { duration: MOTION.base, easing: EASE });
  };
  const tabStyle = useAnimatedStyle(() => ({ opacity: fade.value, transform: [{ translateX: slide.value }] }));

  const pickDay = (ymd: string) => {
    haptic('selection');
    apply(withDay(draft, ymd, mode === 'date' ? undefined : limit));
    setMonth(ymd.slice(0, 7)); // stays on the Date tab; the user opens Time themselves
  };

  const dayName = (ymd: string) => t(`calendar.weekday.${weekdayKey(ymd)}`);
  const dYmd = toISTDate(draft);
  const header =
    mode === 'time' ? (title ?? t('when.pickTime'))
    : mode === 'date' ? `${dayName(dYmd)}, ${dayMonth(dYmd)} ${dYmd.slice(0, 4)}`
    : `${dayName(dYmd)}, ${dayMonth(dYmd)} · ${formatISTTime(draft)}`;
  const ago = agoLabel(now, draft);
  const canNext = !limitYmd || nextMonth(month) <= limitYmd.slice(0, 7);

  const set = () => { haptic('light'); onConfirm(draft); };

  const ink = { color: colors.ink, fontFamily: font.semibold };
  const muted = { color: colors.muted, fontFamily: font.medium };

  return (
    <Animated.View style={[openStyle, styles.shrink]}>
      <ScrollView style={styles.shrink} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
      <View style={styles.header}>
        <Text accessibilityLiveRegion="polite" style={[ink, { fontSize: mode === 'time' ? 18 : 22 }]}>{header}</Text>
        {mode === 'datetime' && <Text style={[muted, { fontSize: 13 }]}>{t(`when.ago.${ago.key}`, { count: ago.count })}</Text>}
      </View>

      {mode === 'datetime' && <Tabs tab={tab} onChange={go} />}

      <Animated.View style={[styles.body, tabStyle]}>
        {tab === 'date' ? (
          <>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips} keyboardShouldPersistTaps="handled">
              {dayChips(today).map((c) => (
                <Pill key={c.ymd} selected={c.ymd === dYmd} onPress={() => pickDay(c.ymd)}
                  label={c.kind === 'today' ? t('when.today') : c.kind === 'yesterday' ? t('when.yesterday') : t(`calendar.weekday.${c.kind}`)} />
              ))}
            </ScrollView>
            <View style={styles.monthRow}>
              <IconButton icon="chevron-left" iconColor={colors.ink} accessibilityLabel={t('calendar.prevMonth')} onPress={() => setMonth(prevMonth(month))} />
              <Text accessibilityLiveRegion="polite" style={[ink, { fontSize: 16 }]}>{monthLabel(month)}</Text>
              <IconButton icon="chevron-right" iconColor={colors.ink} disabled={!canNext} accessibilityLabel={t('calendar.nextMonth')} onPress={() => setMonth(nextMonth(month))} />
            </View>
            <View style={styles.week}>
              {WEEK.map((w) => (
                <View key={w} style={styles.cell}><Text style={[muted, { fontSize: 12 }]}>{t(`calendar.weekday.${w}`)}</Text></View>
              ))}
            </View>
            {weekRows(monthCells(month, today, limitYmd)).map((week, w) => (
              <View key={w} style={styles.week}>
                {week.map((c, i) => {
                  if (!c?.ymd) return <View key={`p${i}`} style={styles.cell} />;
                  const ymd = c.ymd;
                  const on = ymd === dYmd;
                  return (
                    <View key={ymd} style={styles.cell}>
                      <TouchableRipple
                        borderless
                        disabled={c.disabled}
                        accessibilityRole="button"
                        accessibilityState={{ selected: on, disabled: c.disabled }}
                        accessibilityLabel={`${dayName(ymd)} ${dayMonth(ymd)}`}
                        onPress={() => pickDay(ymd)}
                        style={[
                          styles.day,
                          on && { backgroundColor: colors.primary },
                          c.isToday && !on && { borderWidth: 1.5, borderColor: colors.primary },
                        ]}
                      >
                        <Text style={{
                          fontFamily: on ? font.bold : font.medium, fontSize: 14,
                          color: on ? colors.onPrimary : c.disabled ? colors.muted : colors.ink,
                          opacity: c.disabled ? 0.5 : 1,
                          textDecorationLine: c.disabled ? 'line-through' : 'none',
                        }}>{Number(ymd.slice(8))}</Text>
                      </TouchableRipple>
                    </View>
                  );
                })}
              </View>
            ))}
          </>
        ) : (
          <>
            {mode === 'datetime' && (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips} style={styles.timeChips} keyboardShouldPersistTaps="handled">
                <Pill label={t('when.now')} onPress={() => apply(now)} />
                {OFFSETS.map((min) => (
                  <Pill key={min} onPress={() => apply(offsetFromNow(now, min))}
                    label={min < 60 ? t('when.offsetMin', { count: min }) : t('when.offsetHour', { count: min / 60 })} />
                ))}
                {MEALS.map(([k, hhmm]) => (
                  <Pill key={k} label={t(`when.meal.${k}`)} onPress={() => apply(atTimeOnDay(draft, hhmm))} />
                ))}
              </ScrollView>
            )}
            <Animated.View style={[styles.clock, shakeStyle]}>
              <ClockField
                value={hh}
                label={t('when.hour')}
                error={future}
                onStep={(n) => step('h', n)}
                onDragStart={() => { blocked.current = false; }}
                onChangeText={(v) => {
                  const d = v.replace(/\D/g, '');
                  setHh(d);
                  typed(d, mm, pm);
                  if (d.length === 2 || /^[2-9]$/.test(d)) minRef.current?.focus();
                }}
              />
              <Text style={[ink, styles.colon]}>:</Text>
              <ClockField
                inputRef={minRef}
                value={mm}
                label={t('when.minute')}
                error={future}
                onStep={(n) => step('m', n)}
                onDragStart={() => { blocked.current = false; }}
                onChangeText={(v) => { const d = v.replace(/\D/g, ''); setMm(d); typed(hh, d, pm); }}
              />
              <View accessibilityRole="radiogroup" style={[styles.seg, { borderColor: colors.outline, backgroundColor: colors.container }]}>
                {([false, true] as const).map((isPm) => {
                  const on = pm === isPm;
                  return (
                    <TouchableRipple key={String(isPm)} borderless accessibilityRole="radio" accessibilityState={{ selected: on }}
                      onPress={() => { if (on) return; haptic('selection'); setPm(isPm); typed(hh, mm, isPm); }}
                      style={[styles.segItem, on && { backgroundColor: colors.primary }]}>
                      <Text style={{ color: on ? colors.onPrimary : colors.ink, fontFamily: on ? font.bold : font.medium, fontSize: 14 }}>
                        {t(isPm ? 'when.pm' : 'when.am')}
                      </Text>
                    </TouchableRipple>
                  );
                })}
              </View>
            </Animated.View>
          </>
        )}
        {future && <Text accessibilityLiveRegion="polite" style={{ color: colors.expense, fontFamily: font.medium, fontSize: 13, marginTop: 8 }}>{t('when.future')}</Text>}
      </Animated.View>
      </ScrollView>

      <Dialog.Actions>
        <Button onPress={onDismiss}>{t('common.cancel')}</Button>
        <Button mode="contained" disabled={future || !timeValid} onPress={set} style={{ borderRadius: RADIUS.button }}>{t('when.set')}</Button>
      </Dialog.Actions>
    </Animated.View>
  );
}

/**
 * A typed hour/minute box. Tap to type; drag up/down to step it one notch per 16 dp. Also an
 * adjustable for screen readers (swipe up/down).
 */
function ClockField({ value, label, error, inputRef, onChangeText, onStep, onDragStart }: {
  value: string; label: string; error: boolean; inputRef?: Ref<ComponentRef<typeof TextInput>>;
  onChangeText: (v: string) => void; onStep: (delta: number) => void; onDragStart: () => void;
}) {
  const { colors, font } = useT();
  const last = useRef(0);
  // Plain JS callbacks (runOnJS): each step sets React state, so nothing needs the UI thread.
  const onActivate = () => { last.current = 0; onDragStart(); };
  const onUpdate = (e: { translationY: number }) => {
    const target = Math.round(-e.translationY / NOTCH);
    while (last.current !== target) {
      const d = target > last.current ? 1 : -1;
      last.current += d;
      onStep(d);
    }
  };
  // A small vertical move activates; a tap or sideways move leaves the touch to the TextInput.
  const pan = usePanGesture({ runOnJS: true, activeOffsetY: [-8, 8], failOffsetX: [-24, 24], onActivate, onUpdate });
  const onA11y = (e: AccessibilityActionEvent) => onStep(e.nativeEvent.actionName === 'increment' ? 1 : -1);
  return (
    <View style={styles.fieldWrap}>
      <GestureDetector gesture={pan}>
        <View>
          <TextInput
            ref={inputRef}
            value={value}
            accessibilityLabel={label}
            accessibilityRole="adjustable"
            accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
            onAccessibilityAction={onA11y}
            keyboardType="number-pad"
            maxLength={2}
            selectTextOnFocus
            onChangeText={onChangeText}
            style={[styles.field, { color: colors.ink, fontFamily: font.semibold, borderColor: error ? colors.expense : colors.outline, backgroundColor: colors.container }]}
          />
        </View>
      </GestureDetector>
      <Text style={{ color: colors.muted, fontFamily: font.medium, fontSize: 12 }}>{label}</Text>
    </View>
  );
}

/** Date | Time with a sliding indicator. */
function Tabs({ tab, onChange }: { tab: Tab; onChange: (t: Tab) => void }) {
  const { t } = useTranslation();
  const { colors, font } = useT();
  const { duration } = useMotion();
  const [w, setW] = useState(0);
  const x = useSharedValue(0);
  useEffect(() => { x.value = withTiming(tab === 'time' ? w / 2 : 0, { duration: duration(MOTION.base), easing: EASE }); }, [tab, w, x, duration]);
  const ind = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  return (
    <View accessibilityRole="tablist" onLayout={(e) => setW(e.nativeEvent.layout.width - 8)}
      style={[styles.tabs, { backgroundColor: colors.container, borderColor: colors.hairline }]}>
      {w > 0 && <Animated.View style={[styles.indicator, { width: w / 2, backgroundColor: colors.primary }, ind]} />}
      {(['date', 'time'] as const).map((k) => (
        <TouchableRipple key={k} borderless accessibilityRole="tab" accessibilityState={{ selected: tab === k }}
          style={styles.tab} onPress={() => { if (tab !== k) { haptic('selection'); onChange(k); } }}>
          <Text style={{ color: tab === k ? colors.onPrimary : colors.ink, fontFamily: tab === k ? font.bold : font.medium, fontSize: 14 }}>
            {t(`when.${k}`)}
          </Text>
        </TouchableRipple>
      ))}
    </View>
  );
}

const h12Text = (d: Date) => String(Number(toISTHourMinute(d).slice(0, 2)) % 12 || 12);

const styles = StyleSheet.create({
  dialog: { borderRadius: RADIUS.dialog, borderWidth: 1 },
  shrink: { flexShrink: 1 }, // the body gives way to the keyboard; Cancel / Set stay pinned
  // Paper's first-child top padding doesn't reach through <Body>, so the header carries its own.
  header: { paddingHorizontal: 24, paddingTop: 24, gap: 2 },
  tabs: { flexDirection: 'row', marginHorizontal: 24, marginTop: 16, padding: 4, borderRadius: RADIUS.button, borderWidth: StyleSheet.hairlineWidth },
  indicator: { position: 'absolute', left: 4, top: 4, bottom: 4, borderRadius: RADIUS.button },
  tab: { flex: 1, height: 36, borderRadius: RADIUS.button, alignItems: 'center', justifyContent: 'center' },
  body: { paddingHorizontal: 24, paddingTop: 16 },
  chips: { gap: 8, paddingBottom: 4 },
  timeChips: { marginBottom: 12, flexGrow: 0 },
  monthRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 },
  week: { flexDirection: 'row' },
  cell: { flex: 1, height: 40, alignItems: 'center', justifyContent: 'center' },
  day: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  clock: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'center', gap: 6, paddingVertical: 8 },
  fieldWrap: { alignItems: 'center', gap: 6 },
  field: { width: 72, height: 60, borderWidth: 1, borderRadius: RADIUS.button, textAlign: 'center', fontSize: 30, fontVariant: ['tabular-nums'], padding: 0 },
  colon: { fontSize: 28, height: 60, lineHeight: 60 },
  seg: { flexDirection: 'row', height: 60, marginLeft: 10, padding: 4, borderWidth: 1, borderRadius: RADIUS.button },
  segItem: { width: 44, borderRadius: RADIUS.button, alignItems: 'center', justifyContent: 'center' },
});
