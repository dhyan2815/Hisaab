import { Platform, StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import Svg, { Path, Rect } from 'react-native-svg';
import { useT } from '../theme/theme';

/** Empty ledger page illustration + title + hint (Home, Day detail, Search, lists). */
export function LedgerEmpty({ title, hint }: { title: string; hint?: string }) {
  const { colors, font } = useT();
  return (
    <View style={styles.wrap}>
      {/* On web react-native-svg passes this prop to the DOM, and React warns about it. */}
      <Svg width={132} height={110} viewBox="0 0 132 110" fill="none" {...(Platform.OS !== 'web' && { accessibilityElementsHidden: true })}>
        <Rect x={20} y={8} width={92} height={94} rx={12} strokeWidth={1.5} fill={colors.surface} stroke={colors.outline} />
        <Rect x={20} y={8} width={16} height={94} rx={8} fill={colors.fab} />
        <Path d="M48 34h48M48 52h48M48 70h30" strokeWidth={2} strokeLinecap="round" strokeDasharray="2 6" stroke={colors.outline} />
      </Svg>
      <Text style={[styles.title, { color: colors.ink, fontFamily: font.semibold }]}>{title}</Text>
      {hint && <Text style={[styles.hint, { color: colors.muted, fontFamily: font.regular }]}>{hint}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingTop: 24, paddingHorizontal: 32, alignItems: 'center', gap: 6 },
  title: { fontSize: 17, lineHeight: 24, textAlign: 'center', marginTop: 8 },
  hint: { fontSize: 15, lineHeight: 22, textAlign: 'center' },
});
