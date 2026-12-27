import { router, type Href } from 'expo-router';
import { memo, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { Text, TouchableRipple } from 'react-native-paper';
import Svg, { Circle } from 'react-native-svg';
import { percentUsed } from '../domain/budgets';
import { istMonthRange } from '../lib/dates';
import { formatINR } from '../lib/money';
import { useLiveBudgets, useLiveCategories, useLivePaymentModes, useLiveSums } from '../state/DbProvider';
import { useISTToday } from '../state/useISTToday';
import { useT } from '../theme/theme';
import { RADIUS } from '../theme/tokens';
import { FitText } from '../ui/FitText';
import { IconTile } from '../ui/Group';

const RING = { size: 46, r: 19, width: 5 } as const;
const AROUND = 2 * Math.PI * RING.r;
/** Icons shown on a tile. On a narrow phone, those that don't fit wrap out of sight instead of being cut in half. */
const SHOWN = 4;
const DOT = 30;

/** How much of the overall limit is used, coloured like every budget bar. */
function BudgetRing({ spent, limit }: { spent: number; limit: number }) {
  const { colors, font } = useT();
  const ratio = spent / limit;
  const color = ratio >= 1 ? colors.expense : ratio >= 0.8 ? colors.warnBar : colors.primary;
  const ring = { cx: RING.size / 2, cy: RING.size / 2, r: RING.r, strokeWidth: RING.width, fill: 'none' };
  return (
    <View style={styles.ring}>
      <Svg width={RING.size} height={RING.size} style={StyleSheet.absoluteFill}>
        <Circle {...ring} stroke={colors.container2} />
        {spent > 0 && (
          <Circle {...ring} stroke={color} strokeLinecap="round" strokeDasharray={[Math.min(ratio, 1) * AROUND, AROUND]}
            transform={`rotate(-90 ${RING.size / 2} ${RING.size / 2})`} />
        )}
      </Svg>
      <FitText maxFontSizeMultiplier={1} style={[styles.pct, { color: colors.ink, fontFamily: font.num.semibold }]}>{`${percentUsed(spent, limit)}%`}</FitText>
    </View>
  );
}

/** `said`: what the picture shows, for screen readers, when it says more than the text. */
function Tile({ art, said, title, sub, danger = false, href }: { art: ReactNode; said?: string; title: string; sub: string; danger?: boolean; href: Href }) {
  const { colors, font } = useT();
  return (
    <TouchableRipple borderless accessibilityRole="button" accessibilityLabel={[title, said, sub].filter(Boolean).join(', ')} onPress={() => router.push(href)}
      style={[styles.tile, { backgroundColor: colors.surface, borderColor: colors.hairline }]}>
      <View>
        <View style={styles.art}>{art}</View>
        <Text style={[styles.title, { color: colors.ink, fontFamily: font.semibold }]}>{title}</Text>
        <Text style={[styles.sub, { color: danger ? colors.expense : colors.muted, fontFamily: font.regular }]}>{sub}</Text>
      </View>
    </TouchableRipple>
  );
}

/** Settings' four pages as tiles that already show how things stand: the budget used, your categories, your payment modes. */
export const SettingsTiles = memo(function SettingsTiles() {
  const { t } = useTranslation();
  const cats = useLiveCategories();
  const modes = useLivePaymentModes();
  const budgets = useLiveBudgets();
  const { startDate, endDate } = istMonthRange(useISTToday().slice(0, 7));
  const spent = useLiveSums({ from: startDate, to: endDate, type: 'expense' }).reduce((sum, r) => sum + r.amountRupees, 0);

  const overall = budgets.find((b) => b.categoryId === null);
  const left = overall ? overall.limitRupees - spent : 0;
  const expense = cats.filter((c) => c.type === 'expense');
  return (
    <View style={styles.grid}>
      <View style={styles.pair}>
        <Tile
          href="/settings/budgets"
          title={t('budgets.title')}
          art={overall ? <BudgetRing spent={spent} limit={overall.limitRupees} /> : <IconTile icon="target" />}
          said={overall && `${percentUsed(spent, overall.limitRupees)}%`}
          danger={left < 0}
          sub={overall ? t(left < 0 ? 'budgets.overBy' : 'budgets.left', { amount: formatINR(Math.abs(left)) })
            : budgets.length ? t('settings.budgetCount', { count: budgets.length }) : t('budgets.noLimit')}
        />
        <Tile
          href="/settings/categories"
          title={t('manage.categories')}
          art={<View style={styles.dots}>{expense.slice(0, SHOWN).map((c) => <IconTile key={c.id} icon={c.icon} color={c.color} size={DOT} />)}</View>}
          sub={t('settings.catCount', { expense: expense.length, income: cats.length - expense.length })}
        />
      </View>
      <View style={styles.pair}>
        <Tile
          href="/settings/payment-modes"
          title={t('manage.paymentModes')}
          art={<View style={styles.dots}>{modes.slice(0, SHOWN).map((m) => <IconTile key={m.id} icon={m.icon} size={DOT} />)}</View>}
          sub={t('settings.modeCount', { count: modes.length })}
        />
        <Tile
          href="/settings/export"
          title={t('export.title')}
          art={<><IconTile icon="file-excel-outline" tone="income" /><IconTile icon="file-pdf-box" tone="expense" /></>}
          sub="Excel · PDF"
        />
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  grid: { gap: 10, paddingHorizontal: 16, marginTop: 14 },
  pair: { flexDirection: 'row', gap: 10 },
  tile: { flex: 1, minWidth: 0, padding: 14, borderRadius: RADIUS.card, borderWidth: 1 },
  art: { flexDirection: 'row', alignItems: 'center', gap: 5, height: RING.size },
  dots: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: 5, height: DOT, overflow: 'hidden' },
  ring: { width: RING.size, height: RING.size, alignItems: 'center', justifyContent: 'center', paddingHorizontal: RING.width + 3 },
  pct: { fontSize: 12, fontVariant: ['tabular-nums'] },
  title: { fontSize: 16, lineHeight: 21, marginTop: 10 },
  sub: { fontSize: 13, lineHeight: 17, marginTop: 2 },
});
