import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import {
  BottomSheetBackdrop, BottomSheetFlashList, BottomSheetFlatList, BottomSheetTextInput,
  useBottomSheetTimingConfigs, type BottomSheetBackdropProps, type BottomSheetModal,
} from '@gorhom/bottom-sheet';
import { forwardRef, useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, StyleSheet, View } from 'react-native';
import { IconButton, Text, TouchableRipple } from 'react-native-paper';
import type { Category, PaymentMode } from '../db/schema';
import { presetName } from '../i18n';
import { useT } from '../theme/theme';
import { RADIUS } from '../theme/tokens';
import { avatarColors } from '../ui/avatar';
import { haptic } from '../ui/haptics';
import { EASE, MOTION, useMotion } from '../ui/motion';
import { SHEET_SNAP, sheetFooterPadding, useSheetFrame } from '../ui/sheet';
import { SheetModal } from '../ui/SheetModal';

type Icon = keyof typeof MaterialCommunityIcons.glyphMap;

type Item = Category | PaymentMode;

// The library's web BottomSheetFlashList renders nothing, so the browser preview uses its FlatList.
const SheetList = (Platform.OS === 'web' ? BottomSheetFlatList : BottomSheetFlashList) as typeof BottomSheetFlashList;

/**
 * Picker sheet stacked over the Add sheet: every visible category of the type (searchable), or with
 * kind="paymentMode" every payment mode. Payment modes have no colour, so their avatar uses primary.
 */
export const CategoryPicker = forwardRef<BottomSheetModal, {
  cats: Item[]; selectedId?: string; onPick: (id: string) => void; kind?: 'category' | 'paymentMode'; title?: string;
  /** A "New …" row and a pencil on each row. */
  onAdd?: () => void; onEdit?: (c: Item) => void;
}>(function CategoryPicker({ cats, selectedId, onPick, kind = 'category', title, onAdd, onEdit }, ref) {
  const { t } = useTranslation();
  const { colors, font, dark } = useT();
  const { duration } = useMotion();
  const { topInset, bottom } = useSheetFrame();
  const animationConfigs = useBottomSheetTimingConfigs({ duration: duration(MOTION.base), easing: EASE });
  const [q, setQ] = useState('');
  const editLabel = t(kind === 'category' ? 'manage.editCategory' : 'manage.editPaymentMode');
  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return needle ? cats.filter((c) => presetName(kind, c).toLowerCase().includes(needle)) : cats;
  }, [cats, q, kind]);
  const backdrop = useCallback(
    (p: BottomSheetBackdropProps) => <BottomSheetBackdrop {...p} appearsOnIndex={0} disappearsOnIndex={-1} />,
    [],
  );
  return (
    <SheetModal
      ref={ref}
      stackBehavior="push"
      snapPoints={[SHEET_SNAP.picker]}
      topInset={topInset}
      enableDynamicSizing={false}
      animationConfigs={animationConfigs}
      backdropComponent={backdrop}
      onDismiss={() => setQ('')}
      backgroundStyle={{ backgroundColor: colors.surface, borderRadius: RADIUS.sheet }}
      handleIndicatorStyle={{ backgroundColor: colors.outline, width: 36 }}
    >
      <View style={styles.head}>
        <Text variant="titleLarge" style={{ color: colors.ink }}>{title ?? t('add.allCategories')}</Text>
        {kind === 'category' && <View style={[styles.search, { borderColor: colors.outline, backgroundColor: colors.background }]}>
          <MaterialCommunityIcons name="magnify" size={20} color={colors.muted} />
          <BottomSheetTextInput
            value={q}
            onChangeText={setQ}
            placeholder={t('add.searchCategories')}
            placeholderTextColor={colors.muted}
            style={[styles.input, { color: colors.ink, fontFamily: font.medium }]}
          />
        </View>}
      </View>
      <SheetList
        data={shown}
        keyExtractor={(c: Item) => c.id}
        keyboardShouldPersistTaps="handled"
        // The last row scrolls fully above the navigation bar.
        contentContainerStyle={{ paddingBottom: sheetFooterPadding(bottom) }}
        ListHeaderComponent={onAdd && (
          <TouchableRipple accessibilityRole="button" onPress={onAdd} style={[styles.row, { borderBottomColor: colors.hairline }]}>
            <View style={styles.rowIn}>
              <View style={[styles.avatar, { backgroundColor: colors.primaryContainer }]}>
                <MaterialCommunityIcons name="plus" size={22} color={colors.primary} />
              </View>
              <Text style={[styles.name, { color: colors.primary, fontFamily: font.semibold }]}>{t(kind === 'category' ? 'manage.addCategory' : 'manage.addPaymentMode')}</Text>
            </View>
          </TouchableRipple>
        )}
        ListEmptyComponent={<Text style={[styles.empty, { color: colors.muted }]}>{t('search.empty')}</Text>}
        renderItem={({ item: c }: { item: Item }) => {
          const av = avatarColors('color' in c ? c.color : colors.primary, dark);
          const on = c.id === selectedId;
          // A deleted row (kept for the entry being edited) has no pencil.
          const editable = onEdit && !c.deletedAt ? c : null;
          return (
            // Siblings, not nested, so TalkBack can reach the pencil.
            <View style={[styles.line, { borderBottomColor: colors.hairline }]}>
            <TouchableRipple
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              onPress={() => {
                haptic('selection');
                onPick(c.id);
              }}
              style={styles.pick}
            >
              <View style={styles.rowIn}>
                <View style={[styles.avatar, { backgroundColor: av.bg }]}>
                  <MaterialCommunityIcons name={c.icon as Icon} size={20} color={av.fg} />
                </View>
                <Text style={[styles.name, { color: colors.ink, fontFamily: font.semibold }]} numberOfLines={1}>{presetName(kind, c)}</Text>
                {on && <MaterialCommunityIcons name="check" size={22} color={colors.primary} />}
              </View>
            </TouchableRipple>
            {editable && (
              <IconButton icon="pencil-outline" size={20} iconColor={colors.muted} style={styles.pencil}
                accessibilityLabel={`${editLabel}: ${presetName(kind, editable)}`} onPress={() => onEdit!(editable)} />
            )}
            </View>
          );
        }}
      />
    </SheetModal>
  );
});

const styles = StyleSheet.create({
  head: { paddingHorizontal: 16, paddingBottom: 8, gap: 12 },
  search: { flexDirection: 'row', alignItems: 'center', gap: 10, height: 46, paddingHorizontal: 14, borderRadius: RADIUS.button, borderWidth: 1 },
  input: { flex: 1, fontSize: 15, padding: 0 },
  row: { paddingHorizontal: 20, paddingVertical: 11, borderBottomWidth: StyleSheet.hairlineWidth },
  line: { flexDirection: 'row', alignItems: 'center', borderBottomWidth: StyleSheet.hairlineWidth },
  pick: { flex: 1, paddingLeft: 20, paddingRight: 12, paddingVertical: 11 },
  pencil: { marginRight: 8 },
  rowIn: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  name: { flex: 1, fontSize: 16 },
  empty: { textAlign: 'center', padding: 24 },
});
