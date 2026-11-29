import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { formatINR } from '../lib/money';
import { useT } from '../theme/theme';

/** "TODAY · SUN 29 NOV" with the day's net (income − expense) on the right. */
export const DayHeader = memo(function DayHeader({ label, net }: { label: string; net?: number }) {
  const { colors, font } = useT();
  return (
    <View style={styles.day}>
      <Text style={[styles.text, { color: colors.muted, fontFamily: font.bold }]}>{label}</Text>
      {net !== undefined && (
        <Text style={[styles.text, { color: colors.muted, fontFamily: font.num.bold }]}>
          {`${net < 0 ? '−' : '+'}${formatINR(Math.abs(net))}`}
        </Text>
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  day: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: 16, paddingBottom: 6, paddingHorizontal: 20, marginTop: 8 },
  text: { fontSize: 12, letterSpacing: 0.7, textTransform: 'uppercase', fontVariant: ['tabular-nums'] },
});
