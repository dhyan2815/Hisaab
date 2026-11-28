import { Stack } from 'expo-router';
import { memo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View } from 'react-native';
import { HelperText, List, Text, TextInput, useTheme } from 'react-native-paper';
import { removeBudget, upsertBudget, type Budget } from '../../src/db/repo/budgets';
import { presetName } from '../../src/i18n';
import { paiseToInput, parseRupeesToPaise } from '../../src/lib/money';
import { ensurePermission } from '../../src/notify/channel';
import { useDb, useLiveBudgets, useLiveCategories } from '../../src/state/DbProvider';

/** Commits on blur/submit: empty removes the limit, a valid amount saves it, anything else shows an error. */
const LimitInput = memo(function LimitInput({ label, budget, onCommit }: {
  label: string; budget?: Budget; onCommit: (paise: number | null) => void;
}) {
  const { t } = useTranslation();
  const [text, setText] = useState(budget ? paiseToInput(budget.limitPaise) : '');
  const trimmed = text.trim();
  const paise = trimmed ? parseRupeesToPaise(trimmed) : null;
  const bad = !!trimmed && !paise;
  const commit = () => {
    if (bad) return;
    if (paise !== (budget?.limitPaise ?? null)) onCommit(paise);
  };
  return (
    <View>
      <TextInput
        mode="outlined"
        label={label}
        placeholder={t('budgets.noLimit')}
        value={text}
        onChangeText={setText}
        onEndEditing={commit}
        onSubmitEditing={commit}
        keyboardType="decimal-pad"
        left={<TextInput.Affix text="₹" />}
        error={bad}
      />
      {bad && <HelperText type="error">{t('search.badAmount')}</HelperText>}
    </View>
  );
});

export default function BudgetsScreen() {
  const { t } = useTranslation();
  const theme = useTheme();
  const { db, userId } = useDb();
  const budgets = useLiveBudgets();
  const cats = useLiveCategories().filter((c) => c.type === 'expense');
  const byCat = new Map(budgets.map((b) => [b.categoryId, b]));

  const commit = (categoryId: string | null) => (paise: number | null) => {
    const existing = byCat.get(categoryId);
    if (paise === null) {
      if (existing) removeBudget(db, existing.id);
      return;
    }
    upsertBudget(db, userId, categoryId, paise);
    void ensurePermission(); // asks only the first time
  };

  return (
    <ScrollView style={{ backgroundColor: theme.colors.background }} contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
      <Stack.Screen options={{ title: t('budgets.title') }} />
      <LimitInput label={t('budgets.overallLimit')} budget={byCat.get(null)} onCommit={commit(null)} />
      <List.Subheader style={styles.sub}>{t('budgets.perCategory')}</List.Subheader>
      {cats.filter((c) => !c.hidden || byCat.has(c.id)).map((c) => (
        <LimitInput key={c.id} label={presetName('category', c)} budget={byCat.get(c.id)} onCommit={commit(c.id)} />
      ))}
      <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>{t('budgets.hint')}</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({ body: { padding: 16, gap: 12 }, sub: { paddingHorizontal: 0 } });
