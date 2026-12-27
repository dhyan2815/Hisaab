import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { LinearGradient } from 'expo-linear-gradient';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { Text, TouchableRipple } from 'react-native-paper';
import Svg, { G, Path } from 'react-native-svg';
import { initials } from '../lib/profile';
import { useDb, useLiveProfile } from '../state/DbProvider';
import { heroTheme, useT } from '../theme/theme';
import { RADIUS, WALLET } from '../theme/tokens';
import { depth } from '../ui/depth';
import { ROSETTE } from '../ui/pocketShape';
import { useBackup } from './BackupStatus';

const ART = 190;

/**
 * The top of Settings: who you are and whether your entries are backed up, on the same indigo as Home's pocket.
 * Tapping the name opens Account; tapping the backup line backs up now. Without sign-in it carries the app's name.
 */
export function PassbookCard({ onOpen }: { onOpen: () => void }) {
  const { t } = useTranslation();
  const theme = useT();
  const { dark, font } = theme;
  const { colors } = useMemo(() => heroTheme(theme), [theme]);
  const { identity } = useDb();
  const p = useLiveProfile();
  const backup = useBackup();
  const name = identity.linked ? p?.name : null;
  const title = name || 'Hisaab';
  const sub = (name && p?.email) || t('account.title');
  const tone = backup.failed ? colors.expense : colors.ink;
  return (
    <View style={[styles.card, { backgroundColor: colors.ground, boxShadow: depth(dark).wallet }]}>
      <LinearGradient colors={[dark ? WALLET.glow.dark : WALLET.glow.light, colors.ground]} start={{ x: 1, y: 0 }} end={{ x: 0.35, y: 0.9 }} style={[StyleSheet.absoluteFill, styles.round]} />
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.round]}>
        <Svg width={ART} height={ART} viewBox="-120 -120 240 240" style={styles.art}>
          <G><Path d={ROSETTE} fill="none" stroke={WALLET.cash[0]} strokeOpacity={0.16} strokeWidth={0.9} /></G>
        </Svg>
      </View>
      <TouchableRipple borderless accessibilityRole="button" accessibilityLabel={`${t('profile.title')}, ${title}, ${sub}`} onPress={onOpen} style={styles.who}>
        <View style={styles.row}>
          <View style={styles.face}>
            {name
              ? <Text maxFontSizeMultiplier={1.2} style={{ color: WALLET.ink, fontFamily: font.bold, fontSize: 19 }}>{initials(name)}</Text>
              : <MaterialCommunityIcons name="wallet" size={26} color={WALLET.ink} />}
          </View>
          <View style={styles.mid}>
            <Text style={[styles.name, { color: colors.ink, fontFamily: font.semibold }]}>{title}</Text>
            <Text style={[styles.sub, { color: colors.muted, fontFamily: font.regular }]}>{sub}</Text>
          </View>
          <MaterialCommunityIcons name="chevron-right" size={22} color={colors.ink} />
        </View>
      </TouchableRipple>
      <TouchableRipple borderless accessibilityRole="button" accessibilityLabel={`${backup.text}. ${backup.hint}`} onPress={backup.onPress} style={styles.stamp}>
        <View style={[styles.row, styles.stampRow]}>
          <MaterialCommunityIcons name={backup.icon} size={18} color={tone} />
          <Text style={[styles.stampText, { color: tone, fontFamily: font.medium }]}>{backup.text}</Text>
          <MaterialCommunityIcons name="refresh" size={18} color={colors.ink} />
        </View>
      </TouchableRipple>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { marginHorizontal: 16, marginTop: 4, padding: 8, borderRadius: RADIUS.card },
  // Clipped here, not on the card: clipping the card would cut its own shadow on Android.
  round: { borderRadius: RADIUS.card, overflow: 'hidden' },
  art: { position: 'absolute', right: -48, top: -58 },
  who: { borderRadius: RADIUS.button },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 10, paddingTop: 12, paddingBottom: 14 },
  face: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center', backgroundColor: WALLET.cash[0] },
  mid: { flex: 1, minWidth: 0 },
  name: { fontSize: 19, lineHeight: 25 },
  sub: { fontSize: 13, lineHeight: 18, marginTop: 2 },
  stamp: { borderRadius: RADIUS.button, borderWidth: 1.3, borderStyle: 'dashed', borderColor: 'rgba(201,208,255,0.42)', backgroundColor: 'rgba(255,255,255,0.1)' },
  stampRow: { gap: 10, minHeight: 48, paddingHorizontal: 12, paddingTop: 6, paddingBottom: 6 },
  stampText: { flex: 1, fontSize: 13, lineHeight: 18 },
});
