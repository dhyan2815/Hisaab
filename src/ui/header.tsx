import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import type { AppTheme } from '../theme/theme';

/** Flat Midnight app bar on the ground colour, 22 dp title, no shadow. Tabs and stack screens share it. */
export const headerOptions = ({ colors, font }: AppTheme) => ({
  headerStyle: { backgroundColor: colors.background },
  headerShadowVisible: false,
  headerTintColor: colors.ink,
  headerTitleAlign: 'left' as const,
  headerTitleStyle: { fontFamily: font.semibold, fontSize: 22, color: colors.ink },
});

/** Title with a muted subtitle line ("Sunday, 29 Nov 2026"). */
export function HeaderTitle({ title, subtitle, theme }: { title: string; subtitle?: string; theme: AppTheme }) {
  const { colors, font } = theme;
  return (
    <View>
      <Text style={[styles.title, { color: colors.ink, fontFamily: font.semibold }]}>{title}</Text>
      {subtitle && <Text style={[styles.sub, { color: colors.muted, fontFamily: font.medium }]}>{subtitle}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 22, lineHeight: 26, letterSpacing: -0.4 },
  sub: { fontSize: 13, lineHeight: 16 },
});
