import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Pressable, StyleSheet, Text } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useT } from '../theme/theme';
import { RADIUS } from '../theme/tokens';
import { depth } from './depth';
import { haptic } from './haptics';
import { MOTION, useMotion } from './motion';
import { useTabBarSpace } from './barScroll';

/** The "New" pill on Categories and Payment modes, just above the tab bar. Adding an entry is the bar's own button (#102). */
export function AddFab({ label, onPress }: { label: string; onPress: () => void }) {
  const { colors, font, dark } = useT();
  const { reduce } = useMotion();
  const bottom = useTabBarSpace();
  const scale = useSharedValue(1);
  const press = (to: number) => {
    scale.value = reduce ? 1 : withSpring(to, MOTION.spring);
  };
  const anim = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return (
    <Animated.View style={[styles.wrap, { bottom }, anim]} pointerEvents="box-none">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        onPressIn={() => {
          haptic('selection');
          press(0.96);
        }}
        onPressOut={() => press(1)}
        onPress={onPress}
        style={[styles.fab, { backgroundColor: colors.fab, boxShadow: depth(dark).float }]}
      >
        <MaterialCommunityIcons name="plus" size={26} color={colors.onFab} />
        <Text style={[styles.label, { color: colors.onFab, fontFamily: font.bold }]}>{label}</Text>
      </Pressable>
    </Animated.View>
  );
}

/** Space a list keeps clear under its last row for this pill, on top of `useTabBarSpace()`. */
export const FAB_SPACE = 56 + 16;

const styles = StyleSheet.create({
  wrap: { position: 'absolute', alignSelf: 'center' },
  fab: {
    minWidth: 140, height: 56, paddingHorizontal: 24, borderRadius: RADIUS.fab,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
  },
  label: { fontSize: 16 },
});
