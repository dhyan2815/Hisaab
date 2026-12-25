import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useEffect, useRef, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, {
  measure, scrollTo, useAnimatedRef, useAnimatedStyle, useScrollOffset, useSharedValue, withSpring, type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { dragTarget, shiftFor } from '../domain/drag';
import { useT } from '../theme/theme';
import { Group } from '../ui/Group';
import { useBarScroll } from '../ui/barScroll';
import { haptic } from '../ui/haptics';
import { MOTION, useMotion } from '../ui/motion';

/** Finger this close to the list's top/bottom edge scrolls it. */
const EDGE = 60;
const SCROLL_STEP = 8;
const LONG_PRESS_MS = 300;

type Shared = {
  active: SharedValue<number>; target: SharedValue<number>; dragY: SharedValue<number>; rowH: SharedValue<number>;
  startScroll: SharedValue<number>; scroll: SharedValue<number>; count: number; reduce: boolean;
};

/**
 * Drag-to-reorder list for short lists (#19, under ~30 rows: plain map inside one ScrollView). Drag starts at
 * once on the ⋮⋮ handle, or after a long-press anywhere on the row; a short tap still reaches the row.
 * `onReorder(from, to)` fires once on drop; the parent writes the new order and re-renders.
 */
export function DragList<T>({ items, keyOf, renderItem, onReorder, header, footer, groupStyle, contentContainerStyle }: {
  items: T[];
  keyOf: (item: T) => string;
  renderItem: (item: T, index: number, handle: ReactNode) => ReactNode;
  onReorder: (from: number, to: number) => void;
  header?: ReactNode;
  footer?: ReactNode;
  groupStyle?: StyleProp<ViewStyle>;
  contentContainerStyle?: StyleProp<ViewStyle>;
}) {
  const { reduce } = useMotion();
  const ref = useAnimatedRef<Animated.ScrollView>();
  const scroll = useScrollOffset(ref);
  const barScroll = useBarScroll();
  const active = useSharedValue(-1);
  const target = useSharedValue(-1);
  const dragY = useSharedValue(0);
  const rowH = useSharedValue(0);
  const startScroll = useSharedValue(0);
  const shared: Shared = { active, target, dragY, rowH, startScroll, scroll, count: items.length, reduce };

  // A drop waits for the parent's new order before rows snap back, so nothing flickers in between.
  const key = items.map(keyOf).join('|');
  const lastKey = useRef(key);
  useEffect(() => {
    if (lastKey.current === key) return;
    lastKey.current = key;
    active.value = -1;
    dragY.value = 0;
  }, [key, active, dragY]);

  const drop = (from: number, to: number) => {
    haptic('light');
    if (from === to) return;
    onReorder(from, to);
  };

  return (
    <Animated.ScrollView ref={ref} {...barScroll} contentContainerStyle={contentContainerStyle}>
      {header}
      <Group style={groupStyle}>
        {items.map((item, index) => (
          <DragRow
            key={keyOf(item)}
            index={index}
            shared={shared}
            scrollRef={ref}
            onLift={() => haptic('selection')}
            onDrop={drop}
            onLayoutHeight={index === 0 ? (h) => { rowH.value = h; } : undefined}
            render={(handle) => renderItem(item, index, handle)}
          />
        ))}
      </Group>
      {footer}
    </Animated.ScrollView>
  );
}

function DragRow({ index, shared, scrollRef, onLift, onDrop, onLayoutHeight, render }: {
  index: number;
  shared: Shared;
  scrollRef: ReturnType<typeof useAnimatedRef<Animated.ScrollView>>;
  onLift: () => void;
  onDrop: (from: number, to: number) => void;
  onLayoutHeight?: (h: number) => void;
  render: (handle: ReactNode) => ReactNode;
}) {
  const { t } = useTranslation();
  const { colors } = useT();
  const { active, target, dragY, rowH, startScroll, scroll, count, reduce } = shared;

  const onActivate = () => {
    'worklet';
    active.value = index;
    target.value = index;
    dragY.value = 0;
    startScroll.value = scroll.value;
    scheduleOnRN(onLift);
  };
  const onUpdate = (e: { translationY: number; absoluteY: number }) => {
    'worklet';
    dragY.value = e.translationY + (scroll.value - startScroll.value);
    target.value = dragTarget(index, dragY.value, rowH.value, count);
    const box = measure(scrollRef);
    if (!box) return;
    if (e.absoluteY < box.pageY + EDGE) scrollTo(scrollRef, 0, Math.max(0, scroll.value - SCROLL_STEP), false);
    else if (e.absoluteY > box.pageY + box.height - EDGE) scrollTo(scrollRef, 0, scroll.value + SCROLL_STEP, false);
  };
  const onDeactivate = () => {
    'worklet';
    const from = active.value;
    const to = target.value;
    if (from === to) {
      active.value = -1;
      dragY.value = 0;
    }
    scheduleOnRN(onDrop, from, to);
  };
  // Worklets Babel plugin rejects object spread in gesture hook args: list props explicitly.
  const handlePan = usePanGesture({ onActivate, onUpdate, onDeactivate });
  const rowPan = usePanGesture({ onActivate, onUpdate, onDeactivate, activateAfterLongPress: LONG_PRESS_MS });

  const style = useAnimatedStyle(() => {
    const lifted = active.value === index;
    if (lifted) return { transform: [{ translateY: dragY.value }], zIndex: 2, elevation: 6, backgroundColor: colors.surface };
    const shift = active.value < 0 ? 0 : shiftFor(index, active.value, target.value, rowH.value);
    // Snap (no spring) when nothing is dragged: the new order is already in place.
    return {
      transform: [{ translateY: reduce || active.value < 0 ? shift : withSpring(shift, MOTION.spring) }],
      zIndex: 0, elevation: 0, backgroundColor: 'transparent',
    };
  });

  const handle = (
    <GestureDetector gesture={handlePan}>
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.handle}>
        <MaterialCommunityIcons name="drag-vertical" size={22} color={colors.muted} accessibilityLabel={t('manage.dragHandle')} />
      </View>
    </GestureDetector>
  );

  return (
    <GestureDetector gesture={rowPan}>
      <Animated.View style={style} onLayout={onLayoutHeight && ((e) => onLayoutHeight(e.nativeEvent.layout.height))}>
        {render(handle)}
      </Animated.View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  handle: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
});
