import {
  BottomSheetBackdrop, BottomSheetFooter, BottomSheetModal, BottomSheetScrollView, useBottomSheetTimingConfigs,
  type BottomSheetBackdropProps, type BottomSheetFooterProps,
} from '@gorhom/bottom-sheet';
import { forwardRef, useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { BackHandler, StyleSheet, View } from 'react-native';
import { Button, Text } from 'react-native-paper';
import { FitText } from '../ui/FitText';
import { SHEET_SNAP, sheetBodyPadding, sheetFooterPadding, useSheetFrame } from '../ui/sheet';
import type { Category, Entry } from '../db/schema';
import { filterTotal } from '../domain/reports';
import { activeCategories, filterByCategories } from '../export/filter';
import { presetName } from '../i18n';
import { formatINR } from '../lib/money';
import { useT } from '../theme/theme';
import { RADIUS } from '../theme/tokens';
import { ActionButton } from '../ui/ActionButton';
import { haptic } from '../ui/haptics';
import { EASE, MOTION, useMotion } from '../ui/motion';
import { Pill } from '../ui/Pill';

type Props = {
  entries: Entry[];
  categories: Category[];
  actionLabel: string;
  onExport: (selected: ReadonlySet<string>) => void;
};

const FOOTER_HEIGHT = 112;

/** Category picker shown before a file is made (#54). The selection starts empty (= everything) on every open. */
export const ExportSheet = forwardRef<BottomSheetModal, Props>(function ExportSheet({ entries, categories, actionLabel, onExport }, ref) {
  const { t } = useTranslation();
  const { colors, font } = useT();
  const { duration } = useMotion();
  const { topInset, bottom } = useSheetFrame();
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const [open, setOpen] = useState(false);
  const animationConfigs = useBottomSheetTimingConfigs({ duration: duration(MOTION.base), easing: EASE });
  const dismiss = useCallback(() => (ref as { current: BottomSheetModal | null }).current?.dismiss(), [ref]);

  // Android Back closes the sheet instead of leaving the screen.
  useEffect(() => {
    if (!open) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { dismiss(); return true; });
    return () => sub.remove();
  }, [open, dismiss]);

  const set = (ids: string[], on: boolean) => {
    haptic('selection');
    setSelected((s) => {
      const next = new Set(s);
      for (const id of ids) if (on) next.add(id); else next.delete(id);
      return next;
    });
  };

  const active = activeCategories(entries, categories);
  const kept = filterByCategories(entries, selected);
  const total = filterTotal(kept);
  const count = [...active.income, ...active.expense].filter((c) => selected.has(c.id)).length;

  const section = (title: string, tone: string, list: Category[]) => {
    if (!list.length) return null;
    const ids = list.map((c) => c.id);
    const all = ids.every((id) => selected.has(id));
    return (
      <View style={styles.section}>
        <View style={styles.sectionHead}>
          <View style={[styles.dot, { backgroundColor: tone }]} />
          <Text style={{ flex: 1, color: colors.ink, fontFamily: font.bold, fontSize: 14 }}>{title}</Text>
          <Button compact textColor={colors.primary} onPress={() => set(ids, !all)}>{t(all ? 'export.clear' : 'export.selectAll')}</Button>
        </View>
        <View style={styles.wrap}>
          {list.map((c) => (
            <Pill key={c.id} icon={c.icon} label={presetName('category', c)} selected={selected.has(c.id)} onPress={() => set([c.id], !selected.has(c.id))} />
          ))}
        </View>
      </View>
    );
  };

  const backdrop = useCallback(
    (p: BottomSheetBackdropProps) => <BottomSheetBackdrop {...p} appearsOnIndex={0} disappearsOnIndex={-1} />,
    [],
  );
  const footer = (p: BottomSheetFooterProps) => (
    <BottomSheetFooter {...p}>
      <View style={[styles.footer, { backgroundColor: colors.surface, borderTopColor: colors.hairline, paddingBottom: sheetFooterPadding(bottom) }]}>
        <View style={styles.sum}>
          <Text style={{ flex: 1, color: colors.muted, fontFamily: font.medium, fontSize: 13 }}>
            {`${count ? t('export.selected', { count }) : t('export.allCategories')} · ${t('search.count', { count: kept.length })}`}
          </Text>
          <FitText style={{ flexShrink: 1, color: colors.income, fontFamily: font.num.semibold, fontSize: 13 }}>{`+${formatINR(total.inRupees)}`}</FitText>
          <FitText style={{ flexShrink: 1, color: colors.expense, fontFamily: font.num.semibold, fontSize: 13 }}>{`−${formatINR(total.outRupees)}`}</FitText>
        </View>
        <ActionButton onPress={() => { dismiss(); onExport(selected); }}>{actionLabel}</ActionButton>
      </View>
    </BottomSheetFooter>
  );

  return (
    <BottomSheetModal
      ref={ref}
      snapPoints={[SHEET_SNAP.export]}
      topInset={topInset}
      enableDynamicSizing={false}
      enablePanDownToClose
      animationConfigs={animationConfigs}
      backdropComponent={backdrop}
      footerComponent={footer}
      backgroundStyle={{ backgroundColor: colors.surface, borderRadius: RADIUS.sheet }}
      handleIndicatorStyle={{ backgroundColor: colors.outline, width: 36 }}
      // From the first frame of the animation, so an early Back can't leave the screen under an opening sheet.
      onAnimate={(_, to) => setOpen(to >= 0)}
      onChange={(i) => setOpen(i >= 0)}
      onDismiss={() => { setOpen(false); setSelected(new Set()); }}
    >
      <BottomSheetScrollView contentContainerStyle={[styles.body, { paddingBottom: sheetBodyPadding(FOOTER_HEIGHT, bottom) }]}>
        <View style={styles.sectionHead}>
          <Text variant="titleLarge" style={{ flex: 1, color: colors.ink }}>{t('export.sheetTitle')}</Text>
          {count > 0 && <Button compact textColor={colors.primary} onPress={() => setSelected(new Set())}>{t('search.reset')}</Button>}
        </View>
        <Text style={{ color: colors.muted, fontFamily: font.medium, fontSize: 13 }}>{t('export.sheetHint')}</Text>
        {section(t('add.income'), colors.income, active.income)}
        {section(t('add.expense'), colors.expense, active.expense)}
      </BottomSheetScrollView>
    </BottomSheetModal>
  );
});

const styles = StyleSheet.create({
  body: { paddingHorizontal: 16, paddingTop: 4, gap: 6 },
  section: { marginTop: 8, gap: 6 },
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  footer: { paddingHorizontal: 16, paddingTop: 12, gap: 10, borderTopWidth: StyleSheet.hairlineWidth },
  sum: { flexDirection: 'row', alignItems: 'center', gap: 8 },
});
