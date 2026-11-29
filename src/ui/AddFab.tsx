import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Pressable, StyleSheet, Text } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useT } from '../theme/theme';
import { RADIUS } from '../theme/tokens';
import { haptic } from './haptics';
import { MOTION, useMotion } from './motion';

/** The "Add" pill: extended FAB floating above the tab bar on Home, Calendar and Day detail. */
export function AddFab({ label, onPress, bottom = 16 }: { label: string; onPress: () => void; bottom?: number }) {
  const { colors, font, dark } = useT();
  const { reduce } = useMotion();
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
        style={[styles.fab, { backgroundColor: colors.fab, shadowColor: dark ? colors.primary : '#0B0D12' }]}
      >
        <MaterialCommunityIcons name="plus" size={26} color={colors.onFab} />
        <Text style={[styles.label, { color: colors.onFab, fontFamily: font.bold }]}>{label}</Text>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', alignSelf: 'center' },
  fab: {
    minWidth: 140, height: 56, paddingHorizontal: 24, borderRadius: RADIUS.fab,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    elevation: 8, shadowOpacity: 0.45, shadowRadius: 15, shadowOffset: { width: 0, height: 12 },
  },
  label: { fontSize: 16 },
});
