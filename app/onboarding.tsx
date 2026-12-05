import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { HelperText, IconButton, Text, TouchableRipple } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { wipeLocal } from '../src/auth/accountActions';
import { API_URL, signInEnabled } from '../src/auth/config';
import { googleIdToken } from '../src/auth/googleClient';
import { exchangeGoogleToken, planSignIn } from '../src/auth/googleSignIn';
import { saveIdentity } from '../src/auth/identity';
import { secureStore } from '../src/auth/secureStore';
import { BalanceForm } from '../src/components/BalanceForm';
import { DateTimeButton } from '../src/components/DateTimeButton';
import { profileComplete, restoreProfile, saveProfile } from '../src/db/repo/profile';
import { restoreSettings, updateSettings, type SettingsPatch } from '../src/db/repo/settings';
import type { Language } from '../src/i18n';
import { formatISTTime, istDateTime, toISTDate, toISTHourMinute } from '../src/lib/dates';
import { formatINR } from '../src/lib/money';
import { canGoBack, canGoForward, canJump as canJumpTo, pendingEdit } from '../src/lib/onboarding';
import { isEmail, isName, NAME_MAX, phoneDigits, toPhone } from '../src/lib/profile';
import { useDb, useLiveProfile, useLiveSettings } from '../src/state/DbProvider';
import { useT, type AppTheme } from '../src/theme/theme';
import { RADIUS } from '../src/theme/tokens';
import { ActionButton } from '../src/ui/ActionButton';
import { Field } from '../src/ui/Group';
import { haptic } from '../src/ui/haptics';
import { KhataMark } from '../src/ui/KhataMark';

const LANGS: Language[] = ['en', 'gu'];
type Step = 'signin' | 'name' | 'email' | 'phone' | 'language' | 'balance' | 'reminder';

/**
 * S02 sign-in -> name -> email -> phone (optional), then S03-S06: language -> track balance? (+ opening
 * balance) -> reminder time. Account steps only when sign-in is configured; settings steps only until
 * onboarded. One field per screen; every step saves locally first and syncs later.
 */
export default function Onboarding() {
  const { t } = useTranslation();
  const theme = useT();
  const { colors, font } = theme;
  const { db, userId, identity, restart } = useDb();
  const s = useLiveSettings();
  const prof = useLiveProfile();
  // Fixed at mount: Sign in restarts the app, which remounts this screen at the next step.
  const [steps] = useState<Step[]>(() => [
    ...(signInEnabled ? (['signin', 'name', 'email', 'phone'] as const) : []),
    ...(s.onboarded ? [] : (['language', 'balance', 'reminder'] as const)),
  ]);
  const [index, setIndex] = useState(() => {
    const done = (k: Step) => (k === 'signin' ? !!identity.linked : k === 'name' || k === 'email' || k === 'phone' ? profileComplete(prof) : false);
    const i = steps.findIndex((k) => !done(k));
    return i < 0 ? steps.length - 1 : i;
  });
  const step = steps[index];
  // Furthest step reached. Bars up to it are tappable; relaunch resumes at the first unfinished step.
  const [reached, setReached] = useState(index);
  useEffect(() => setReached((r) => Math.max(r, index)), [index]);
  const nav = { steps, index, reached, linked: !!identity.linked };
  const canJump = (i: number) => canJumpTo(i, nav);
  const [trackBalance, setTrackBalance] = useState(false);
  const [name, setName] = useState(prof?.name ?? identity.draft?.name ?? '');
  const [email, setEmail] = useState(prof?.email ?? identity.draft?.email ?? '');
  const [digits, setDigits] = useState(phoneDigits(prof?.phone ?? null));
  const goTo = (i: number) => { haptic('selection'); setTrackBalance(false); setIndex(i); };
  // › saves an edited name/email/phone first, as Next does; an invalid edit keeps › off.
  const edit = pendingEdit(step, { name, email, digits }, prof);
  const forward = () => {
    if (edit && edit !== 'invalid') saveProfile(db, userId, edit);
    goTo(index + 1);
  };
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const today = toISTDate(new Date());
  const save = (patch: SettingsPatch) => { updateSettings(db, userId, patch); };
  const next = () => setIndex((i) => Math.min(i + 1, steps.length - 1));

  // Settings arrive from the cloud mid-onboarding (a returning user's full pull), or the last step
  // set onboarded: go Home.
  const wasOnboarded = useRef(!!s.onboarded).current;
  useEffect(() => {
    if (s.onboarded && !wasOnboarded) router.replace('/');
  }, [s.onboarded, wasOnboarded]);

  /** Last step done. Already onboarded (account steps only): Home now; else the effect above navigates. */
  const finish = (patch: SettingsPatch = {}) => {
    if (s.onboarded) router.replace('/');
    else save({ ...patch, onboarded: 1 });
  };
  const nextOrFinish = () => (index === steps.length - 1 ? finish() : next());

  const signIn = async () => {
    setBusy(true);
    setError(null);
    try {
      const google = await googleIdToken();
      if (!google) return setBusy(false); // picker cancelled
      const plan = planSignIn(await exchangeGoogleToken(API_URL!, google.idToken, identity), identity, google);
      // Behind the splash: wipe (the account lives elsewhere), switch identity, restore a saved profile.
      await restart(async () => {
        if (plan.wipe) await wipeLocal(db, () => Notifications.cancelAllScheduledNotificationsAsync());
        await saveIdentity(secureStore, plan.identity);
        if (plan.restore) restoreProfile(db, plan.identity.userId, plan.restore);
        if (plan.restoreSettings) restoreSettings(db, plan.identity.userId, plan.restoreSettings);
      });
    } catch (e) {
      console.warn('sign-in failed', e);
      setError(t('signIn.failed'));
      setBusy(false);
    }
  };

  const heading = (title: string, hint?: string) => (
    <View style={styles.heading}>
      <Text variant="headlineMedium" style={{ color: colors.ink }}>{title}</Text>
      {hint && <Text variant="bodyLarge" style={{ color: colors.muted }}>{hint}</Text>}
    </View>
  );
  const note = (text: string) => <Text style={[styles.note, { color: colors.muted, fontFamily: font.regular }]}>{text}</Text>;
  const nextButton = (onPress: () => void, disabled = false) => (
    <ActionButton icon="chevron-right" contentStyle={styles.iconRight} disabled={disabled} onPress={onPress}>{t('onboarding.next')}</ActionButton>
  );

  if (step === 'signin') {
    return (
      <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
        <View style={styles.signInTop}>
          <KhataMark size={56} />
          <Text style={[styles.hero, { color: colors.ink, fontFamily: font.semibold }]}>
            {t('signIn.headline1')}{'\n'}<Text style={{ color: colors.muted }}>{t('signIn.headline2')}</Text>
          </Text>
          <View style={[styles.sample, { backgroundColor: colors.surface, borderColor: colors.hairline }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <Text style={[styles.caps, { color: colors.muted, fontFamily: font.semibold, fontSize: 11 }]}>{t('home.balance')}</Text>
            <Text style={{ color: colors.ink, fontFamily: font.num.semibold, fontSize: 40, fontVariant: ['tabular-nums'] }}>{formatINR(6248050)}</Text>
            <View style={styles.row}>
              <Text style={{ color: colors.income, fontFamily: font.num.semibold, fontSize: 14 }}>{`+${formatINR(5300000)}`}</Text>
              <Text style={{ color: colors.expense, fontFamily: font.num.semibold, fontSize: 14 }}>{`−${formatINR(1824000)}`}</Text>
            </View>
          </View>
        </View>
        <View style={styles.footer}>
          <ActionButton
            loading={busy}
            disabled={busy}
            icon={({ size }) => <MaterialCommunityIcons name="google" size={size} color={colors.onPrimary} />}
            onPress={signIn}
          >
            {t('signIn.google')}
          </ActionButton>
          {error && <HelperText type="error" style={styles.center}>{error}</HelperText>}
          <Text style={[styles.signInNote, { color: colors.muted, fontFamily: font.regular }]}>{t('signIn.note')}</Text>
          <Text style={[styles.signInTerms, { color: colors.muted, fontFamily: font.regular }]}>{t('signIn.terms')}</Text>
        </View>
      </SafeAreaView>
    );
  }

  let body: ReactNode;
  let footer: ReactNode;
  if (step === 'name') {
    body = (
      <>
        {heading(t('profile.name'), t('profile.nameHint'))}
        <Field label={t('profile.nameLabel')} value={name} onChangeText={setName} maxLength={NAME_MAX} autoCapitalize="words" autoComplete="name" />
      </>
    );
    footer = nextButton(() => { saveProfile(db, userId, { name }); next(); }, !isName(name));
  } else if (step === 'email') {
    const fromGoogle = !!identity.draft?.email || !!prof?.email;
    body = (
      <>
        {heading(t('profile.email'), fromGoogle ? t('profile.emailHint') : undefined)}
        <Field label={t('profile.emailLabel')} value={email} onChangeText={setEmail} editable={!fromGoogle} keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
      </>
    );
    footer = nextButton(() => { saveProfile(db, userId, { email }); next(); }, !isEmail(email));
  } else if (step === 'phone') {
    const phone = toPhone(digits);
    body = (
      <>
        {heading(t('profile.phone'), t('profile.phoneHint'))}
        <Field
          label={t('profile.phoneLabel')}
          prefix="+91"
          value={digits}
          onChangeText={(v) => setDigits(v.replace(/\D/g, '').slice(0, 10))}
          keyboardType="number-pad"
          autoComplete="tel-national"
          maxLength={10}
          error={digits.length > 0 && !phone}
        />
        {digits.length > 0 && !phone && <HelperText type="error">{t('profile.invalidPhone')}</HelperText>}
      </>
    );
    footer = (
      <View style={styles.row}>
        {/* Skip only once name and email are saved: they're required, the phone isn't. */}
        <ActionButton tone="outline" style={styles.flex} disabled={!profileComplete(prof)} onPress={nextOrFinish}>{t('onboarding.skip')}</ActionButton>
        <ActionButton style={styles.flex} disabled={!phone} onPress={() => { saveProfile(db, userId, { phone }); nextOrFinish(); }}>{t('onboarding.next')}</ActionButton>
      </View>
    );
  } else if (step === 'language') {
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
    footer = nextButton(next);
  } else if (step === 'balance' && !trackBalance) {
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
        <ActionButton tone="outline" style={styles.flex} onPress={() => { save({ balanceEnabled: 0 }); next(); }}>{t('onboarding.no')}</ActionButton>
        <ActionButton style={styles.flex} onPress={() => setTrackBalance(true)}>{t('onboarding.yes')}</ActionButton>
      </View>
    );
  } else if (step === 'balance') {
    body = (
      <>
        {heading(t('balance.opening'))}
        <BalanceForm
          initialRupees={0}
          initialDate={today}
          saveLabel={t('onboarding.next')}
          onSave={(rupees, date) => {
            save({ balanceEnabled: 1, openingBalanceRupees: rupees, balanceStartDate: date });
            next();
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
          title={t('settings.reminderTime')}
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
        <View style={styles.progress}>
          {steps.map((k, i) => (
            <Pressable
              key={k}
              style={styles.flex}
              hitSlop={{ top: 14, bottom: 14 }}
              disabled={!canJump(i)}
              accessibilityRole="button"
              accessibilityLabel={t('onboarding.goToStep', { n: i + 1 })}
              accessibilityState={{ disabled: !canJump(i), selected: i === index }}
              onPress={() => goTo(i)}
            >
              <View style={[styles.seg, { backgroundColor: i <= index ? colors.primary : colors.container2 }]} />
            </Pressable>
          ))}
        </View>
        <View style={styles.stepRow}>
          <IconButton
            icon="chevron-left"
            iconColor={colors.ink}
            style={styles.arrow}
            disabled={!canGoBack(nav)}
            accessibilityLabel={t('onboarding.prevStep')}
            onPress={() => goTo(index - 1)}
          />
          <Text style={{ color: colors.muted, fontFamily: font.semibold, fontSize: 13 }}>{t('onboarding.step', { n: index + 1, total: steps.length })}</Text>
          <IconButton
            icon="chevron-right"
            iconColor={colors.ink}
            style={styles.arrow}
            disabled={!canGoForward(nav) || edit === 'invalid'}
            accessibilityLabel={t('onboarding.nextStep')}
            onPress={forward}
          />
        </View>
      </View>
      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">{body}</ScrollView>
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
  signInTop: { flex: 1, paddingHorizontal: 24, paddingTop: 56, gap: 22 },
  hero: { fontSize: 44, lineHeight: 46, letterSpacing: -1.5 },
  sample: { marginTop: 14, padding: 18, borderRadius: RADIUS.card, borderWidth: 1, gap: 10 },
  signInNote: { textAlign: 'center', fontSize: 13, lineHeight: 19, marginTop: 12 },
  signInTerms: { textAlign: 'center', fontSize: 12, lineHeight: 17, marginTop: 8 },
  center: { textAlign: 'center' },
  top: { paddingTop: 16, paddingHorizontal: 24, gap: 12 },
  progress: { flexDirection: 'row', gap: 6 },
  // Negative margin lines the chevrons up with the bar edges; 48dp touch targets.
  stepRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginHorizontal: -12, marginVertical: -8 },
  arrow: { width: 48, height: 48, margin: 0 },
  seg: { height: 6, borderRadius: 999 },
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
