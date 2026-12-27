import { BottomSheetBackdrop, BottomSheetScrollView, useBottomSheetTimingConfigs, type BottomSheetBackdropProps, type BottomSheetModal } from '@gorhom/bottom-sheet';
import { forwardRef, useCallback, type ReactNode } from 'react';
import { StyleSheet } from 'react-native';
import { Text } from 'react-native-paper';
import { useT } from '../theme/theme';
import { RADIUS } from '../theme/tokens';
import { EASE, MOTION, useMotion } from './motion';
import { sheetFooterPadding, useSheetFrame } from './sheet';
import { SheetModal } from './SheetModal';

/** A sheet as tall as its content (it scrolls once that is too tall), under a title. */
export const TitledSheet = forwardRef<BottomSheetModal, { title: string; children: ReactNode }>(function TitledSheet({ title, children }, ref) {
  const { colors } = useT();
  const { duration } = useMotion();
  const { topInset, bottom } = useSheetFrame();
  const animationConfigs = useBottomSheetTimingConfigs({ duration: duration(MOTION.base), easing: EASE });
  const backdrop = useCallback((p: BottomSheetBackdropProps) => <BottomSheetBackdrop {...p} appearsOnIndex={0} disappearsOnIndex={-1} />, []);
  return (
    <SheetModal
      ref={ref}
      topInset={topInset}
      enablePanDownToClose
      animationConfigs={animationConfigs}
      backdropComponent={backdrop}
      backgroundStyle={{ backgroundColor: colors.surface, borderRadius: RADIUS.sheet }}
      handleIndicatorStyle={{ backgroundColor: colors.outline, width: 36 }}
    >
      <BottomSheetScrollView contentContainerStyle={[styles.body, { paddingBottom: sheetFooterPadding(bottom) + 8 }]}>
        <Text accessibilityRole="header" variant="titleLarge" style={{ color: colors.ink }}>{title}</Text>
        {children}
      </BottomSheetScrollView>
    </SheetModal>
  );
});

const styles = StyleSheet.create({
  body: { paddingHorizontal: 20, paddingTop: 6, gap: 14 },
});
