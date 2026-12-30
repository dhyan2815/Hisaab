import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { Text, TouchableRipple } from 'react-native-paper';
import type { Category, Entry, PaymentMode } from '../db/schema';
import { presetName } from '../i18n';
import { formatISTTime } from '../lib/dates';
import { formatSignedINR } from '../lib/money';
import { useT } from '../theme/theme';
import Animated from 'react-native-reanimated';
import { avatarColors } from '../ui/avatar';
import { usePressScale } from '../ui/usePressScale';

type Icon = keyof typeof MaterialCommunityIcons.glyphMap;

type Props = {
  entry: Entry;
  category?: Category;
  mode?: PaymentMode;
  onPress?: (e: Entry) => void;
};

/** Ledger row: tinted category avatar, name, "note · mode · time", signed amount. Hairline below. */
export const EntryRow = memo(function EntryRow({ entry, category, mode, onPress }: Props) {
  useTranslation(); // memo skips re-renders on unchanged props; this subscribes the row to language changes
  const { colors, font, dark } = useT();
  const press = usePressScale();
  const av = avatarColors(category?.color ?? colors.muted, dark);
  // Large text leaves no room beside the mode and time, so the note gets its own line.
  const stacked = useWindowDimensions().fontScale > 1.3;
  // Note truncates on its own; payment mode and time stay fully visible.
  const meta = [mode && presetName('paymentMode', mode), formatISTTime(new Date(entry.occurredAt))].filter(Boolean).join(' · ');
  return (
    <TouchableRipple onPress={onPress && (() => onPress(entry))} onPressIn={press.onPressIn} onPressOut={press.onPressOut} style={[styles.row, { borderBottomColor: colors.hairline }]}>
      <Animated.View style={[styles.inner, press.style]}>
        <View style={[styles.avatar, { backgroundColor: av.bg }]}>
          <MaterialCommunityIcons name={(category?.icon ?? 'help') as Icon} size={20} color={av.fg} />
        </View>
        <View style={styles.mid}>
          <Text numberOfLines={1} style={[styles.title, { color: colors.ink, fontFamily: font.semibold }]}>
            {category ? presetName('category', category) : '—'}
          </Text>
          <View style={!stacked && styles.subRow}>
            {!!entry.note && <Text numberOfLines={1} style={[styles.sub, styles.note, { color: colors.muted, fontFamily: font.regular }]}>{entry.note}</Text>}
            <Text numberOfLines={1} style={[styles.sub, styles.meta, { color: colors.muted, fontFamily: font.regular }]}>{entry.note && !stacked ? ` · ${meta}` : meta}</Text>
          </View>
        </View>
        <Text style={[styles.amount, { color: entry.type === 'expense' ? colors.expense : colors.income, fontFamily: font.num.semibold }]}>
          {formatSignedINR(entry.amountRupees, entry.type)}
        </Text>
      </Animated.View>
    </TouchableRipple>
  );
});

const styles = StyleSheet.create({
  row: { paddingHorizontal: 20, paddingVertical: 11, borderBottomWidth: StyleSheet.hairlineWidth },
  inner: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  mid: { flex: 1, gap: 2 },
  title: { fontSize: 16, lineHeight: 20 },
  sub: { fontSize: 13, lineHeight: 17 },
  subRow: { flexDirection: 'row' },
  note: { flexShrink: 1 },
  meta: { flexShrink: 0 },
  amount: { fontSize: 16, fontVariant: ['tabular-nums'] },
});
