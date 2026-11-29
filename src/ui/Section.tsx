import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { Text } from 'react-native-paper';
import { useT } from '../theme/theme';
import { RADIUS } from '../theme/tokens';

/** Surface card with a hairline, a 17 dp title and an optional right-hand accessory. */
export function Section({ title, right, children, style }: { title?: string; right?: ReactNode; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { colors, font } = useT();
  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.hairline }, style]}>
      {(title || right) && (
        <View style={styles.head}>
          {title && <Text accessibilityRole="header" style={[styles.title, { color: colors.ink, fontFamily: font.semibold }]}>{title}</Text>}
          {right}
        </View>
      )}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { marginHorizontal: 16, marginTop: 12, padding: 18, borderRadius: RADIUS.card, borderWidth: 1 },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, gap: 8 },
  title: { fontSize: 17, flexShrink: 1 },
});
