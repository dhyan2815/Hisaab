import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Text, TouchableRipple } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { BalanceForm } from '../src/components/BalanceForm';
import { DateTimeButton } from '../src/components/DateTimeButton';
import { updateSettings, type SettingsPatch } from '../src/db/repo/settings';
import type { Language } from '../src/i18n';
import { formatISTTime, istDateTime, toISTDate, toISTHourMinute } from '../src/lib/dates';
import { formatINR } from '../src/lib/money';
import { useDb, useLiveSettings } from '../src/state/DbProvider';
import { useT, type AppTheme } from '../src/theme/theme';
import { RADIUS } from '../src/theme/tokens';
import { ActionButton } from '../src/ui/ActionButton';
import { haptic } from '../src/ui/haptics';
import { KhataMark } from '../src/ui/KhataMark';

const LANGS: Language[] = ['en', 'gu'];

/** 3 steps (S03–S06): language → track balance? (+ opening balance) → reminder time. */
export default function Onboarding() {
  const { t } = useTranslation();
  const theme = useT();
  const { colors, font } = theme;
  const { db, userId } = useDb();
  const s = useLiveSettings();
  const [step, setStep] = useState(0);
  const [trackBalance, setTrackBalance] = useState(false);
  const today = toISTDate(new Date());
  const save = (patch: SettingsPatch) => { updateSettings(db, userId, patch); };

  const finish = (patch: SettingsPatch = {}) => {
    save({ ...patch, onboarded: 1 });
    router.replace('/');
  };

  const heading = (title: string, hint?: string) => (
    <View style={styles.heading}>
      <Text variant="headlineMedium" style={{ color: colors.ink }}>{title}</Text>
      {hint && <Text variant="bodyLarge" style={{ color: colors.muted }}>{hint}</Text>}
    </View>
  );
  const note = (text: string) => <Text style={[styles.note, { color: colors.muted, fontFamily: font.regular }]}>{text}</Text>;

  let body: ReactNode;
  let footer: ReactNode;
  if (step === 0) {
    body = (
      <>
        {heading(t('onboarding.language'), t('onboarding.languageHint'))}
        <View accessibilityRole="radiogroup" style={styles.gap12}>
          {LANGS.map((l) => (
            <LangCard key={l} lang={l} on={s.language === l} theme={theme} onPress={() => save({ language: l })} />
          ))}
        </View>
      </>
    );
    footer = <ActionButton icon="chevron-right" contentStyle={styles.iconRight} onPress={() => setStep(1)}>{t('onboarding.next')}</ActionButton>;
  } else if (step === 1 && !trackBalance) {
    body = (
      <>
        {heading(t('onboarding.trackBalance'), t('onboarding.trackBalanceHint'))}
        <View style={styles.illo}><BalanceIllustration c={colors} /></View>
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.hairline }]}>
          <Text style={{ color: colors.muted, fontFamily: font.semibold, fontSize: 14 }}>{t('onboarding.shownOnHome')}</Text>
          <Text style={{ color: colors.ink, fontFamily: font.num.semibold, fontSize: 20, fontVariant: ['tabular-nums'] }}>
            {`${t('home.balance')} ${formatINR(2500000)}`}
          </Text>
        </View>
        {note(t('onboarding.balanceNote'))}
      </>
    );
    footer = (
      <View style={styles.row}>
        <ActionButton tone="outline" style={styles.flex} onPress={() => { save({ balanceEnabled: 0 }); setStep(2); }}>{t('onboarding.no')}</ActionButton>
        <ActionButton style={styles.flex} onPress={() => setTrackBalance(true)}>{t('onboarding.yes')}</ActionButton>
      </View>
    );
  } else if (step === 1) {
    body = (
      <>
        {heading(t('balance.opening'))}
        <BalanceForm
          initialPaise={0}
          initialDate={today}
          saveLabel={t('onboarding.next')}
          onSave={(paise, date) => {
            save({ balanceEnabled: 1, openingBalancePaise: paise, balanceStartDate: date });
            setStep(2);
          }}
        />
      </>
    );
  } else {
    const at = istDateTime(today, s.reminderTime);
    body = (
      <>
        {heading(t('onboarding.reminder'), t('onboarding.reminderHint'))}
        <DateTimeButton
          mode="time"
          value={at}
          onChange={(d) => save({ reminderTime: toISTHourMinute(d) })}
          renderTrigger={(label, open) => (
            <TouchableRipple
              accessibilityRole="button"
              accessibilityLabel={t('onboarding.changeTime', { time: label })}
              borderless
              onPress={open}
              style={[styles.timeTile, { backgroundColor: colors.primaryContainer }]}
            >
              <View style={styles.timeRow}>
                <MaterialCommunityIcons name="bell-outline" size={28} color={colors.onPrimaryContainer} />
                <Text style={{ color: colors.onPrimaryContainer, fontFamily: font.num.semibold, fontSize: 46, fontVariant: ['tabular-nums'] }}>{label}</Text>
              </View>
            </TouchableRipple>
          )}
        />
        <View style={styles.gap10}>
          <Text variant="labelMedium" style={[styles.caps, { color: colors.muted }]}>{t('onboarding.preview')}</Text>
          <View style={[styles.notif, { backgroundColor: colors.container, borderColor: colors.hairline }]}>
            <View style={styles.notifIcon}><KhataMark size={26} /></View>
            <View style={styles.flexGap3}>
              <Text style={{ color: colors.muted, fontFamily: font.semibold, fontSize: 13 }}>{`${t('reminder.title')} · ${formatISTTime(at)}`}</Text>
              <Text style={{ color: colors.ink, fontFamily: font.bold, fontSize: 15 }}>{t('reminder.body')}</Text>
              <Text style={{ color: colors.muted, fontFamily: font.regular, fontSize: 14 }}>{t('reminder.sub')}</Text>
            </View>
          </View>
        </View>
        {note(t('onboarding.permissionNote'))}
      </>
    );
    footer = (
      <View style={styles.row}>
        <ActionButton tone="outline" style={styles.flex} onPress={() => finish({ reminderTime: '21:30' })}>{t('onboarding.skip')}</ActionButton>
        <ActionButton style={styles.flex} onPress={() => finish()}>{t('onboarding.done')}</ActionButton>
      </View>
    );
  }

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
      <View style={styles.top}>
        <View style={styles.progress} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          {[0, 1, 2].map((i) => (
            <View key={i} style={[styles.seg, { backgroundColor: i <= step ? colors.primary : colors.container2 }]} />
          ))}
        </View>
        <Text style={{ color: colors.muted, fontFamily: font.semibold, fontSize: 13 }}>{t('onboarding.step', { n: step + 1, total: 3 })}</Text>
      </View>
      <ScrollView contentContainerStyle={styles.body}>{body}</ScrollView>
      {footer && <View style={styles.footer}>{footer}</View>}
    </SafeAreaView>
  );
}

/** Each language card is written in its own script, whatever the app language is. */
function LangCard({ lang, on, theme, onPress }: { lang: Language; on: boolean; theme: AppTheme; onPress: () => void }) {
  const { t } = useTranslation();
  const { colors, font } = theme;
  const fixed = (k: string) => t(k, { lng: lang });
  return (
    <TouchableRipple
      accessibilityRole="radio"
      accessibilityState={{ checked: on }}
      borderless
      onPress={() => {
        haptic('selection');
        onPress();
      }}
      style={[styles.lang, on
        ? { borderColor: colors.primary, borderWidth: 2, backgroundColor: colors.primaryContainer }
        : { borderColor: colors.outline, borderWidth: 1.5, backgroundColor: colors.surface }]}
    >
      <View style={styles.langRow}>
        <View style={[styles.radio, { borderColor: on ? colors.primary : colors.muted }]}>
          {on && <View style={[styles.dot, { backgroundColor: colors.primary }]} />}
        </View>
        <View style={styles.flexGap6}>
          <Text style={{ color: colors.ink, fontSize: 20, fontFamily: lang === 'gu' ? 'MuktaVaani_700Bold' : 'InterTight_700Bold' }}>
            {lang === 'gu' ? 'ગુજરાતી' : 'English'}
          </Text>
          <Text style={{ color: colors.muted, fontSize: 15, fontFamily: lang === 'gu' ? 'MuktaVaani_400Regular' : font.num.regular }}>{fixed('launch.tagline')}</Text>
          <Text style={{ color: colors.muted, fontSize: 12, fontFamily: lang === 'gu' ? 'MuktaVaani_500Medium' : font.num.medium }}>{fixed('onboarding.langHint')}</Text>
        </View>
      </View>
    </TouchableRipple>
  );
}

/** S04: opening balance page, income flowing in, expenses flowing out. */
function BalanceIllustration({ c }: { c: AppTheme['colors'] }) {
  return (
    <Svg width={342} height={200} viewBox="0 0 342 200" fill="none" accessibilityLabel="Opening balance plus income minus expenses">
      <Rect x={96} y={20} width={150} height={160} rx={14} strokeWidth={1.5} fill={c.surface} stroke={c.outline} />
      <Rect x={96} y={20} width={22} height={160} rx={10} fill={c.fab} />
      <Path d="M134 62h92M134 90h92M134 118h92M134 146h60" strokeWidth={2} strokeLinecap="round" stroke={c.outline} />
      <Circle cx={46} cy={74} r={26} strokeWidth={2} fill={c.income} fillOpacity={0.16} stroke={c.income} />
      <Path d="M46 62v24M34 74h24" strokeWidth={3} strokeLinecap="round" stroke={c.income} />
      <Path d="M76 80c8 0 12-2 18-6" strokeWidth={2} strokeDasharray="4 5" strokeLinecap="round" stroke={c.income} />
      <Circle cx={296} cy={128} r={26} strokeWidth={2} fill={c.expense} fillOpacity={0.16} stroke={c.expense} />
      <Path d="M284 128h24" strokeWidth={3} strokeLinecap="round" stroke={c.expense} />
      <Path d="M250 118c8 2 12 4 18 8" strokeWidth={2} strokeDasharray="4 5" strokeLinecap="round" stroke={c.expense} />
    </Svg>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  top: { paddingTop: 16, paddingHorizontal: 24, gap: 12 },
  progress: { flexDirection: 'row', gap: 6 },
  seg: { flex: 1, height: 6, borderRadius: 999 },
  body: { paddingHorizontal: 24, paddingTop: 28, paddingBottom: 24, gap: 22 },
  heading: { gap: 10 },
  footer: { paddingHorizontal: 24, paddingBottom: 24, paddingTop: 8 },
  row: { flexDirection: 'row', gap: 12 },
  flex: { flex: 1 },
  iconRight: { flexDirection: 'row-reverse' },
  gap10: { gap: 10 },
  gap12: { gap: 12 },
  flexGap3: { flex: 1, gap: 3 },
  flexGap6: { flex: 1, gap: 6 },
  note: { fontSize: 14, lineHeight: 21 },
  caps: { textTransform: 'uppercase', letterSpacing: 1 },
  illo: { alignItems: 'center', paddingVertical: 10 },
  card: { borderRadius: RADIUS.card, borderWidth: 1, padding: 16, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' },
  lang: { borderRadius: RADIUS.card, padding: 18 },
  langRow: { flexDirection: 'row', gap: 14, alignItems: 'flex-start' },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, alignItems: 'center', justifyContent: 'center', marginTop: 2 },
  dot: { width: 12, height: 12, borderRadius: 6 },
  timeTile: { alignSelf: 'center', borderRadius: RADIUS.card, paddingVertical: 22, paddingHorizontal: 34 },
  timeRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  notif: { borderRadius: 22, borderWidth: 1, paddingVertical: 14, paddingHorizontal: 16, flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  notifIcon: { width: 34, height: 34, borderRadius: 10, backgroundColor: '#2B2A6E', alignItems: 'center', justifyContent: 'center' },
});
