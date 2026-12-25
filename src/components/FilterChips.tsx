import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { Text, TouchableRipple } from 'react-native-paper';
import type { EntryFilter } from '../db/repo/entries';
import type { Category } from '../db/schema';
import { presetName } from '../i18n';
import { useT } from '../theme/theme';
import { RADIUS } from '../theme/tokens';
import { depth } from '../ui/depth';
import { haptic } from '../ui/haptics';

/** Each active type or category of a page's filter as a removable chip (Home, Calendar). */
export function FilterChips({ filter, cats, onChange, style }: {
  filter: EntryFilter; cats: ReadonlyMap<string, Category>;
  onChange: (update: (f: EntryFilter) => EntryFilter) => void; style?: StyleProp<ViewStyle>;
}) {
  const { t } = useTranslation();
  const { colors, font, dark } = useT();
  const chips: { key: string; label: string; remove: (f: EntryFilter) => EntryFilter }[] = [];
  if (filter.type) chips.push({ key: 'type', label: t(`add.${filter.type}`), remove: (f) => ({ ...f, type: undefined }) });
  for (const id of filter.categoryIds ?? []) {
    const c = cats.get(id);
    if (c) chips.push({ key: id, label: presetName('category', c), remove: (f) => ({ ...f, categoryIds: f.categoryIds?.filter((x) => x !== id) }) });
  }
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={[styles.chips, style]}>
      {chips.map((c) => (
        <TouchableRipple key={c.key} borderless accessibilityRole="button" accessibilityLabel={t('search.removeFilter', { name: c.label })}
          onPress={() => { haptic('selection'); onChange(c.remove); }}
          style={[styles.chip, { borderColor: colors.primary, backgroundColor: colors.primaryContainer, boxShadow: depth(dark).rest }]}>
          <View style={styles.chipIn}>
            <Text style={{ color: colors.onPrimaryContainer, fontFamily: font.semibold, fontSize: 13 }}>{c.label}</Text>
            <MaterialCommunityIcons name="close" size={16} color={colors.onPrimaryContainer} />
          </View>
        </TouchableRipple>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  chips: { gap: 8 },
  chip: { height: 32, paddingLeft: 12, paddingRight: 8, borderRadius: RADIUS.chip, borderWidth: 1, justifyContent: 'center' },
  chipIn: { flexDirection: 'row', alignItems: 'center', gap: 4 },
});
