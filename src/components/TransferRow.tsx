import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { Text, TouchableRipple } from 'react-native-paper';
import type { Transfer } from '../db/schema';
import { formatISTTime } from '../lib/dates';
import { formatINR } from '../lib/money';
import { useT } from '../theme/theme';

/** Ledger row for money moved between pots (#19). Neutral colour: it's neither spending (red) nor income (green). */
export const TransferRow = memo(function TransferRow({ transfer, onPress }: { transfer: Transfer; onPress?: (t: Transfer) => void }) {
  const { t } = useTranslation();
  const { colors, font } = useT();
  const title = t('move.label', { from: t(`pots.${transfer.fromPot}`), to: t(`pots.${transfer.toPot}`) });
  const sub = [transfer.note, formatISTTime(new Date(transfer.occurredAt))].filter(Boolean).join(' · ');
  return (
    <TouchableRipple onPress={onPress && (() => onPress(transfer))} style={[styles.row, { borderBottomColor: colors.hairline }]}>
      <View style={styles.inner}>
        <View style={[styles.avatar, { backgroundColor: colors.container }]}>
          {/* → matches the "From → To" title, so the direction reads one way. */}
          <MaterialCommunityIcons name="arrow-right" size={20} color={colors.muted} />
        </View>
        <View style={styles.mid}>
          <Text numberOfLines={1} style={[styles.title, { color: colors.ink, fontFamily: font.semibold }]}>{title}</Text>
          <Text numberOfLines={1} style={[styles.sub, { color: colors.muted, fontFamily: font.regular }]}>{sub}</Text>
        </View>
        <Text style={[styles.amount, { color: colors.muted, fontFamily: font.num.semibold }]}>{formatINR(transfer.amountRupees)}</Text>
      </View>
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
  amount: { fontSize: 16, fontVariant: ['tabular-nums'] },
});
