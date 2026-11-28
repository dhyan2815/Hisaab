import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import { Avatar, Text, TouchableRipple, useTheme } from 'react-native-paper';
import type { Category, Entry, PaymentMode } from '../db/schema';
import { presetName } from '../i18n';
import { formatISTTime } from '../lib/dates';
import { formatSignedINR } from '../lib/money';
import { useAppColors } from '../theme/theme';

type Props = {
  entry: Entry;
  category?: Category;
  mode?: PaymentMode;
  onPress?: (e: Entry) => void;
};

export const EntryRow = memo(function EntryRow({ entry, category, mode, onPress }: Props) {
  const theme = useTheme();
  const colors = useAppColors();
  const sub = [mode && presetName('paymentMode', mode), formatISTTime(new Date(entry.occurredAt))].filter(Boolean).join(' · ');
  return (
    <TouchableRipple onPress={onPress && (() => onPress(entry))} style={styles.row}>
      <View style={styles.inner}>
        <Avatar.Icon
          size={40}
          icon={category?.icon ?? 'help'}
          color="#fff"
          style={{ backgroundColor: category?.color ?? theme.colors.outline }}
        />
        <View style={styles.mid}>
          <Text variant="titleMedium" numberOfLines={1}>{category ? presetName('category', category) : '—'}</Text>
          <Text variant="bodySmall" numberOfLines={1} style={{ color: theme.colors.onSurfaceVariant }}>
            {entry.note ? `${entry.note} · ${sub}` : sub}
          </Text>
        </View>
        <Text variant="titleMedium" style={{ color: entry.type === 'expense' ? colors.expense : colors.income }}>
          {formatSignedINR(entry.amountPaise, entry.type)}
        </Text>
      </View>
    </TouchableRipple>
  );
});

const styles = StyleSheet.create({
  row: { paddingHorizontal: 16, paddingVertical: 10 },
  inner: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  mid: { flex: 1 },
});
