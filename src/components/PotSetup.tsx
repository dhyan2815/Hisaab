import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { IconButton, Text } from 'react-native-paper';
import Animated, { FadeInLeft, FadeInRight } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { PotNow } from '../domain/balance';
import type { Pot } from '../domain/pots';
import { rupeesToInput } from '../lib/money';
import { useT } from '../theme/theme';
import { RADIUS } from '../theme/tokens';
import { ActionButton } from '../ui/ActionButton';
import { AnimatedAmount } from '../ui/AnimatedAmount';
import { MOTION, useMotion } from '../ui/motion';
import { Pop } from '../ui/Pop';
import { useBottomInset } from '../ui/useBottomInset';
import { Keypad } from './AmountKeypad';
import { keypadReducer, type KeypadKey } from './keypad';

const STEPS = ['online', 'cash'] as const;
/** Enough to recognise the pot; a longer list would push the amount off small phones. */
const MODES_SHOWN = 5;

type Props = {
  /** What each pot holds now; null when the split was never set up. */
  current: PotNow | null;
  /** Home is showing `current` already, so there is something to compare with. */
  onHome: boolean;
  /** Names of the payment modes that count in each pot. */
  modes: Record<Pot, string[]>;
  /** Each pot's amount now, or null where it was left as it is. */
  onSave: (typed: Record<Pot, number | null>) => void;
  onDismiss: () => void;
};

/**
 * "Cash & online balances" (#19), full screen in two steps: what is in the bank now, then what cash is in hand.
 * Nobody remembers a balance from before their first entry, so the starting amounts are worked out on save.
 */
export function PotSetup({ visible, ...rest }: Props & { visible: boolean }) {
  // Mounted only while open, so it never reopens with half-typed amounts.
  return visible ? <Steps {...rest} /> : null;
}

const amountStyle = (size: number) => ({ fontSize: size, letterSpacing: -size / 36 });

function Steps({ current, onHome, modes, onSave, onDismiss }: Props) {
  const { t } = useTranslation();
  const { colors, font } = useT();
  const { reduce, duration } = useMotion();
  const { top } = useSafeAreaInsets();
  const bottom = useBottomInset();
  const short = useWindowDimensions().height < 700;
  const [step, setStep] = useState(0);
  const [moved, setMoved] = useState(false); // the first step arrives with the screen, not on its own
  // The keypad string per pot; null until its first key.
  const [typed, setTyped] = useState<Record<Pot, string | null>>({ online: null, cash: null });
  const pot = STEPS[step];
  const last = step === STEPS.length - 1;
  const names = [...new Set(modes[pot])];
  const more = names.length - MODES_SHOWN;

  const now = (p: Pot) => current?.[p] ?? 0;
  const shown = (p: Pot) => (typed[p] === null ? now(p) : Number(typed[p]));
  const onKey = useCallback((k: KeypadKey) => setTyped((v) => {
    const was = current?.[pot] ?? 0;
    // The keypad has no minus: a key on an overdrawn amount starts a new one.
    return { ...v, [pot]: keypadReducer(v[pot] ?? (was > 0 ? rupeesToInput(was) : ''), k) };
  }), [current, pot]);

  const goTo = (i: number) => { setMoved(true); setStep(i); };
  const back = () => (step ? goTo(step - 1) : onDismiss());
  const save = () => {
    const changed = (p: Pot) => (typed[p] === null || (current && shown(p) === current[p]) ? null : shown(p));
    onSave({ online: changed('online'), cash: changed('cash') });
  };

  const line = (label: string, rupees: number) => (
    <View style={[styles.line, { backgroundColor: colors.surface, borderColor: colors.hairline }]}>
      <MaterialCommunityIcons name={last ? 'wallet' : 'bank'} size={20} color={colors.primary} />
      <Text style={{ color: colors.muted, fontFamily: font.medium, fontSize: 14 }}>{label}</Text>
      <View style={styles.lineAmount}>
        <AnimatedAmount rupees={rupees} prefix={rupees < 0 ? '−' : ''} style={amountStyle(20)} />
      </View>
    </View>
  );

  return (
    <Modal visible statusBarTranslucent navigationBarTranslucent animationType={reduce ? 'none' : 'slide'} onRequestClose={back}>
      <View style={[styles.screen, { backgroundColor: colors.background, paddingTop: top + 4, paddingBottom: bottom + 16 }]}>
        <View style={styles.head}>
          <IconButton icon="arrow-left" iconColor={colors.ink} style={styles.back} accessibilityLabel={t('tabs.back')} onPress={back} />
          <Text style={[styles.title, { color: colors.ink, fontFamily: font.semibold }]}>{t(`pots.${pot}`)}</Text>
          <Text style={{ color: colors.muted, fontFamily: font.semibold, fontSize: 13 }}>{t('onboarding.step', { n: step + 1, total: STEPS.length })}</Text>
        </View>
        <View style={styles.bars}>
          {STEPS.map((p, i) => <View key={p} style={[styles.bar, { backgroundColor: i <= step ? colors.primary : colors.container2 }]} />)}
        </View>
        <Animated.View key={pot} entering={moved ? (last ? FadeInRight : FadeInLeft).duration(duration(MOTION.base)) : undefined} style={styles.flex}>
          {/* On a short phone the question scrolls; the amount always stays in view. */}
          <ScrollView style={styles.askBox} contentContainerStyle={styles.ask}>
            <Text accessibilityRole="header" style={[styles.question, { color: colors.ink, fontFamily: font.bold }]}>{t(`pots.${pot}Now`)}</Text>
            {!!names.length && (
              <View style={styles.modes}>
                <Text style={{ color: colors.muted, fontFamily: font.regular, fontSize: 13 }}>{t('pots.counts')}</Text>
                {[...names.slice(0, MODES_SHOWN), ...(more > 0 ? [`+${more}`] : [])].map((name) => (
                  <View key={name} style={[styles.mode, { borderColor: colors.outline }]}>
                    <Text numberOfLines={1} style={{ color: colors.muted, fontFamily: font.medium, fontSize: 12 }}>{name}</Text>
                  </View>
                ))}
              </View>
            )}
          </ScrollView>
          <Pop trigger={typed[pot]} style={styles.amount}>
            <View testID="pot-amount" accessibilityLiveRegion="polite" style={styles.center}>
              <AnimatedAmount rupees={shown(pot)} prefix={shown(pot) < 0 ? '−' : ''} style={amountStyle(50)} />
            </View>
          </Pop>
        </Animated.View>
        {last ? line(t('pots.homeTotal'), shown('online') + shown('cash')) : onHome && current && line(t('pots.homeNow'), current.online)}
        <View style={short && styles.shortPad}><Keypad onKey={onKey} fill={short} /></View>
        <ActionButton onPress={last ? save : () => goTo(step + 1)}>{last ? t('common.save') : t('pots.nextCash')}</ActionButton>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  screen: { flex: 1, paddingHorizontal: 20, gap: 12 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  back: { marginLeft: -12 },
  title: { flex: 1, fontSize: 20 },
  bars: { flexDirection: 'row', gap: 6 },
  bar: { flex: 1, height: 4, borderRadius: 2 },
  askBox: { flexGrow: 0, flexShrink: 1 },
  ask: { gap: 12, paddingTop: 8 },
  question: { fontSize: 25, lineHeight: 33, letterSpacing: -0.4 },
  modes: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
  mode: { maxWidth: '100%', borderWidth: 1, borderRadius: RADIUS.chip, paddingHorizontal: 10, paddingVertical: 3 },
  amount: { flexGrow: 1, flexShrink: 0, justifyContent: 'center', paddingVertical: 6 },
  center: { alignItems: 'center' },
  line: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 52, paddingHorizontal: 14, borderRadius: RADIUS.button, borderWidth: 1 },
  shortPad: { height: 200 },
  lineAmount: { flex: 1, alignItems: 'flex-end' },
});
