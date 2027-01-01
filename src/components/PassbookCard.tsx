import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text, TouchableRipple } from 'react-native-paper';
import Animated, { cancelAnimation, Easing, FadeIn, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import Svg, { G, Path } from 'react-native-svg';
import { dayMonth } from '../i18n';
import { formatISTTime, toISTDate } from '../lib/dates';
import { initials } from '../lib/profile';
import { useISTToday } from '../state/useISTToday';
import { useDb, useLiveProfile } from '../state/DbProvider';
import { heroTheme, useT } from '../theme/theme';
import { RADIUS, WALLET } from '../theme/tokens';
import { depth } from '../ui/depth';
import { MOTION, useMotion } from '../ui/motion';
import { ROSETTE } from '../ui/pocketShape';
import { useBackup } from './BackupStatus';

const ART = 190;
/** How long the email line says how the backup went before the email comes back. */
const SAID_MS = 4200;

/** The ring turning round the cloud while a backup runs. It stands still under reduce-motion. */
function Ring({ color }: { color: string }) {
  const { reduce } = useMotion();
  const turn = useSharedValue(0);
  useEffect(() => {
    if (!reduce) turn.value = withRepeat(withTiming(360, { duration: MOTION.slow * 3, easing: Easing.linear }), -1);
    return () => cancelAnimation(turn);
  }, [reduce, turn]);
  const spin = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.value}deg` }] }));
  return <Animated.View pointerEvents="none" style={[styles.ring, { borderTopColor: color }, spin]} />;
}

/**
 * The top of Settings: who you are and whether your entries are backed up, on the same indigo as Home's pocket.
 * Tapping the name opens Account; tapping the cloud backs up now, and the email line says how that went (#126).
 * A backup that needs you keeps that line in red. Without sign-in the card carries the app's name.
 */
export function PassbookCard({ onOpen }: { onOpen: () => void }) {
  const { t } = useTranslation();
  const theme = useT();
  const { dark, font } = theme;
  const { colors } = useMemo(() => heroTheme(theme), [theme]);
  const { identity } = useDb();
  const p = useLiveProfile();
  const backup = useBackup();
  const today = useISTToday();
  const { duration } = useMotion();
  // Taps since the email last showed. A count, so each tap starts the wait again.
  const [said, setSaid] = useState(0);
  const { status, at, failed } = backup;
  // Counted from the end of the backup, not from the tap.
  useEffect(() => {
    if (!said || status === 'syncing') return;
    const timer = setTimeout(() => setSaid(0), SAID_MS);
    return () => clearTimeout(timer);
  }, [said, status]);
  const name = identity.linked ? p?.name : null;
  const title = name || 'Hisaab';
  const sub = (name && p?.email) || t('account.title');
  const tone = failed ? colors.expense : status === 'offline' ? colors.muted : backup.done ? colors.income : colors.ink;
  const icon = status === 'syncing' || (status === 'idle' && !at) ? 'cloud-upload-outline' : backup.icon;
  /** The status in a line short enough to stand where the email does. */
  const short = () => {
    if (status === 'error') return t('sync.errorShort');
    if (status === 'signedOut') return t('sync.signedOutShort');
    if (status !== 'idle' || !at) return backup.text;
    const day = toISTDate(at);
    return t('sync.idle', { when: day === today ? formatISTTime(at) : `${dayMonth(day)}, ${formatISTTime(at)}` });
  };
  const line = failed || said > 0 ? short() : sub;
  const tap = () => { setSaid((n) => n + 1); backup.onPress(); };
  return (
    <View style={[styles.card, { backgroundColor: colors.ground, boxShadow: depth(dark).wallet }]}>
      <LinearGradient colors={[dark ? WALLET.glow.dark : WALLET.glow.light, colors.ground]} start={{ x: 1, y: 0 }} end={{ x: 0.35, y: 0.9 }} style={[StyleSheet.absoluteFill, styles.round]} />
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.round]}>
        <Svg width={ART} height={ART} viewBox="-120 -120 240 240" style={styles.art}>
          <G><Path d={ROSETTE} fill="none" stroke={WALLET.cash[0]} strokeOpacity={0.16} strokeWidth={0.9} /></G>
        </Svg>
      </View>
      <View style={styles.top}>
        <TouchableRipple borderless accessibilityRole="button" accessibilityLabel={`${t('profile.title')}, ${title}, ${sub}`} onPress={onOpen} style={styles.who}>
          <View style={styles.row}>
            <View style={styles.face}>
              {name
                ? <Text maxFontSizeMultiplier={1.2} style={{ color: WALLET.ink, fontFamily: font.bold, fontSize: 19 }}>{initials(name)}</Text>
                : <MaterialCommunityIcons name="wallet" size={26} color={WALLET.ink} />}
            </View>
            <View style={styles.mid}>
              <Text style={[styles.name, { color: colors.ink, fontFamily: font.semibold }]}>{title}</Text>
              {/* The live region stays mounted: Android says nothing for one that arrives already filled. */}
              <View accessibilityLiveRegion="polite">
                <Animated.View key={line} entering={FadeIn.duration(duration(MOTION.base))}>
                  {/* A backup that needs you: the line is a full-size target, so a near miss doesn't open Account. */}
                  <Pressable testID="backup-line" accessible={false} disabled={!failed} onPress={tap} style={failed && styles.retry}>
                    <Text style={[styles.sub, { color: failed ? colors.expense : said > 0 ? colors.ink : colors.muted, fontFamily: failed || said > 0 ? font.semibold : font.regular }]}>
                      {line}
                    </Text>
                  </Pressable>
                </Animated.View>
              </View>
            </View>
          </View>
        </TouchableRipple>
        <TouchableRipple borderless accessibilityRole="button" accessibilityLabel={`${backup.text}. ${backup.hint}`} onPress={tap} style={styles.cloud}>
          <View style={styles.cloudIn}>
            {status === 'syncing' && <Ring color={colors.ink} />}
            <MaterialCommunityIcons name={icon} size={26} color={tone} />
          </View>
        </TouchableRipple>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { marginHorizontal: 16, marginTop: 4, padding: 8, borderRadius: RADIUS.card },
  // Clipped here, not on the card: clipping the card would cut its own shadow on Android.
  round: { borderRadius: RADIUS.card, overflow: 'hidden' },
  art: { position: 'absolute', right: -48, top: -58 },
  top: { flexDirection: 'row', alignItems: 'center', paddingRight: 4 },
  who: { flex: 1, minWidth: 0, borderRadius: RADIUS.button },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 10, paddingTop: 12, paddingBottom: 14 },
  retry: { minHeight: 48 },
  face: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center', backgroundColor: WALLET.cash[0] },
  mid: { flex: 1, minWidth: 0 },
  name: { fontSize: 19, lineHeight: 25 },
  sub: { fontSize: 13, lineHeight: 18, marginTop: 2 },
  cloud: { width: 48, height: 48, borderRadius: 24, backgroundColor: 'rgba(255,255,255,0.1)' },
  cloudIn: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  ring: { position: 'absolute', top: 2, left: 2, right: 2, bottom: 2, borderRadius: 22, borderWidth: 2, borderColor: 'rgba(242,244,248,0.2)' },
});
