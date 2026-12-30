import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { memo, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { HelperText, Text } from 'react-native-paper';
import { removeBudget, upsertBudget, type Budget } from '../../../src/db/repo/budgets';
import { dayMonth, presetName } from '../../../src/i18n';
import { istMonthRange, nextMonth } from '../../../src/lib/dates';
import { percentUsed } from '../../../src/domain/budgets';
import { formatINR, groupInput, rupeesToInput, parseRupees, MAX_RUPEES } from '../../../src/lib/money';
import { ensurePermission } from '../../../src/notify/channel';
import { useDb, useLiveBudgets, useLiveCategories, useLiveEntries } from '../../../src/state/DbProvider';
import { useISTToday } from '../../../src/state/useISTToday';
import { useT } from '../../../src/theme/theme';
import { RADIUS } from '../../../src/theme/tokens';
import { avatarColors } from '../../../src/ui/avatar';
import { useBarScroll, useTabBarSpace } from '../../../src/ui/barScroll';
import { Field, Group } from '../../../src/ui/Group';

type Icon = keyof typeof MaterialCommunityIcons.glyphMap;

/** The category boxes have two widths: this keeps "₹99,99,999" (short) and "₹99,99,99,999" (long) whole at the largest system font size. */
const LIMIT_SCALE = 1.2;
/** More digits than this need the long box, with or without commas. */
const SHORT_DIGITS = 7;

/** Commit on blur/submit: empty removes the limit, a valid amount saves it, anything else shows an error. */
function useLimit(budget: Budget | undefined, onCommit: (rupees: number | null) => void) {
  const [text, setText] = useState(budget ? groupInput(rupeesToInput(budget.limitRupees)) : '');
  const trimmed = text.replace(/,/g, '').trim();
  const rupees = trimmed ? parseRupees(trimmed) : null;
  const bad = !!trimmed && (!rupees || rupees > MAX_RUPEES);
  const commit = () => {
    if (bad) return;
    setText(rupees ? groupInput(rupeesToInput(rupees)) : '');
    if (rupees !== (budget?.limitRupees ?? null)) onCommit(rupees);
  };
  return { text, setText, bad, commit };
}

const Bar = ({ ratio, height }: { ratio: number; height: number }) => {
  const { colors } = useT();
  const c = ratio >= 1 ? colors.expense : ratio >= 0.8 ? colors.warnBar : colors.primary;
  return (
    <View style={{ height, borderRadius: 999, backgroundColor: colors.container2, overflow: 'hidden' }}>
      <View style={{ width: `${Math.min(ratio, 1) * 100}%`, height: '100%', borderRadius: 999, backgroundColor: c }} />
    </View>
  );
};

const CategoryLimit = memo(function CategoryLimit({ name, icon, color, spent, budget, onCommit }: {
  name: string; icon: string; color: string; spent: number; budget?: Budget; onCommit: (rupees: number | null) => void;
}) {
  const { t } = useTranslation();
  const { colors, font, dark } = useT();
  const { text, setText, bad, commit } = useLimit(budget, onCommit);
  const av = avatarColors(color, dark);
  const ratio = budget ? spent / budget.limitRupees : 0;
  const tone = ratio >= 1 ? colors.expense : ratio >= 0.8 ? colors.warn : colors.muted;
  return (
    <View style={styles.catRow}>
      <View style={[styles.avatar, { backgroundColor: av.bg }]}>
        <MaterialCommunityIcons name={icon as Icon} size={18} color={av.fg} />
      </View>
      <View style={styles.flex}>
        <Text style={{ color: colors.ink, fontFamily: font.semibold, fontSize: 15 }}>{name}</Text>
        {budget && <View style={styles.mini}><Bar ratio={ratio} height={6} /></View>}
        <Text style={[styles.spent, { color: tone, fontFamily: font.num.medium }]}>
          {budget ? t('budgets.spentPct', { amount: formatINR(spent), pct: percentUsed(spent, budget.limitRupees) }) : t('budgets.spentMonth', { amount: formatINR(spent) })}
        </Text>
        {bad && <HelperText type="error" padding="none">{t('search.badAmount')}</HelperText>}
      </View>
      {/* The input is the whole box, with ₹ drawn over it, so a tap anywhere in the box starts typing. */}
      <View style={[styles.limit, text.replace(/,/g, '').length > SHORT_DIGITS && styles.limitLong]}>
        <Text style={[styles.rupee, { color: colors.muted, fontFamily: font.semibold }]} maxFontSizeMultiplier={LIMIT_SCALE}>₹</Text>
        <TextInput
          accessibilityLabel={t('budgets.limitFor', { name })}
          placeholder={t('budgets.none')}
          maxFontSizeMultiplier={LIMIT_SCALE}
          placeholderTextColor={colors.muted}
          value={text}
          onChangeText={setText}
          onEndEditing={commit}
          onSubmitEditing={commit}
          keyboardType="number-pad"
          style={[styles.limitInput, { color: colors.ink, fontFamily: font.num.semibold, borderColor: bad ? colors.expense : colors.outline, backgroundColor: colors.background }]}
        />
      </View>
    </View>
  );
});

export default function BudgetsScreen() {
  const { t } = useTranslation();
  const { colors, font } = useT();
  const { db, userId } = useDb();
  const today = useISTToday();
  const month = today.slice(0, 7);
  const range = istMonthRange(month);
  const monthEntries = useLiveEntries({ from: range.startDate, to: range.endDate, type: 'expense' });
  const budgets = useLiveBudgets();
  const cats = useLiveCategories().filter((c) => c.type === 'expense');
  const barScroll = useBarScroll();
  const space = useTabBarSpace();
  const byCat = new Map(budgets.map((b) => [b.categoryId, b]));
  const spentBy = useMemo(() => {
    const m = new Map<string | null, number>();
    for (const e of monthEntries) {
      m.set(e.categoryId, (m.get(e.categoryId) ?? 0) + e.amountRupees);
      m.set(null, (m.get(null) ?? 0) + e.amountRupees);
    }
    return m;
  }, [monthEntries]);

  const commit = (categoryId: string | null) => (rupees: number | null) => {
    const existing = byCat.get(categoryId);
    if (rupees === null) {
      if (existing) removeBudget(db, existing.id);
      return;
    }
    upsertBudget(db, userId, categoryId, rupees);
    void ensurePermission(); // asks only the first time
  };

  const overall = byCat.get(null);
  const overallLimit = useLimit(overall, commit(null));
  const totalSpent = spentBy.get(null) ?? 0;
  const ratio = overall ? totalSpent / overall.limitRupees : 0;
  // Limited categories first (most used budgets on top), then the rest in sort order.
  const shown = [...cats].sort((a, b) => Number(byCat.has(b.id)) - Number(byCat.has(a.id)));

  return (
    <ScrollView style={{ backgroundColor: colors.background }} {...barScroll} contentContainerStyle={{ paddingBottom: space }} keyboardShouldPersistTaps="handled">
      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.hairline }]}>
        <Field
          label={t('budgets.overallLimit')}
          prefix="₹"
          placeholder={t('budgets.noLimit')}
          value={overallLimit.text}
          onChangeText={overallLimit.setText}
          onEndEditing={overallLimit.commit}
          onSubmitEditing={overallLimit.commit}
          keyboardType="number-pad"
          error={overallLimit.bad}
        />
        {overallLimit.bad && <HelperText type="error" padding="none">{t('search.badAmount')}</HelperText>}
        {overall && <Bar ratio={ratio} height={10} />}
        <Text style={[styles.spent, { color: colors.muted, fontFamily: font.num.medium }]}>
          {overall
            ? t('budgets.overallSpent', { amount: formatINR(totalSpent), pct: percentUsed(totalSpent, overall.limitRupees), date: dayMonth(`${nextMonth(month)}-01`, t) })
            : t('budgets.spentMonth', { amount: formatINR(totalSpent) })}
        </Text>
      </View>
      <Group title={t('budgets.perCategory')}>
        {shown.map((c) => (
          <CategoryLimit
            key={c.id}
            name={presetName('category', c)}
            icon={c.icon}
            color={c.color}
            spent={spentBy.get(c.id) ?? 0}
            budget={byCat.get(c.id)}
            onCommit={commit(c.id)}
          />
        ))}
      </Group>
      <Text style={[styles.hint, { color: colors.muted, fontFamily: font.regular }]}>{t('budgets.hint')}</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  card: { marginHorizontal: 16, marginTop: 4, padding: 16, gap: 12, borderRadius: RADIUS.card, borderWidth: 1 },
  flex: { flex: 1, minWidth: 0 },
  catRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingVertical: 12, paddingHorizontal: 16 },
  avatar: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  mini: { marginTop: 8 },
  spent: { fontSize: 12, marginTop: 6, fontVariant: ['tabular-nums'] },
  limit: { width: 118, height: 48, justifyContent: 'center' },
  limitLong: { width: 150 },
  rupee: { position: 'absolute', left: 13.5, zIndex: 1, fontSize: 15, pointerEvents: 'none' },
  limitInput: { height: 48, fontSize: 15, paddingVertical: 0, paddingLeft: 27, paddingRight: 12, borderRadius: RADIUS.button, borderWidth: 1.5 },
  hint: { fontSize: 13, lineHeight: 19, marginHorizontal: 20, marginTop: 16 },
});
