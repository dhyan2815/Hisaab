import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type TextStyle } from 'react-native';
import { TouchableRipple } from 'react-native-paper';
import Animated, { interpolateColor, useAnimatedStyle, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import { dateLabel } from '../i18n';
import { formatISTTime } from '../lib/dates';
import { useT } from '../theme/theme';
import { EASE, MOTION, useMotion } from '../ui/motion';
import { WhenPicker, type WhenMode } from './WhenPicker';

type Icon = keyof typeof MaterialCommunityIcons.glyphMap;

/** Text that flashes the primary colour once whenever `flash` changes (after Set). */
export function FlashText({ flash, color, style, children, numberOfLines }: {
  flash: number; color: string; style?: StyleProp<TextStyle>; children: ReactNode; numberOfLines?: number;
}) {
  const { colors } = useT();
  const { reduce } = useMotion();
  const p = useSharedValue(0);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (reduce) return;
    const step = { duration: MOTION.base, easing: EASE };
    p.value = withSequence(withTiming(1, step), withTiming(0, step));
  }, [flash, reduce, p]);
  const anim = useAnimatedStyle(() => ({ color: interpolateColor(p.value, [0, 1], [color, colors.primary]) }));
  return <Animated.Text numberOfLines={numberOfLines} style={[style, anim]}>{children}</Animated.Text>;
}

/**
 * Shows an IST date and/or time; tapping opens the WhenPicker. `pill` = outlined 40 dp pill with a
 * chevron, `link` = primary text. `prefix` goes before the value ("Counting from 1 Nov 2026").
 * `renderTrigger` replaces the trigger; its `flash` counter feeds a FlashText. `max` defaults to
 * now for date modes (no future); time-only mode has no limit.
 */
export function DateTimeButton({ mode, value, onChange, max, title, icon, variant = 'pill', prefix, display, renderTrigger }: {
  mode: WhenMode; value: Date; onChange: (d: Date) => void; max?: Date; title?: string; icon?: string;
  variant?: 'pill' | 'link'; prefix?: string; display?: string;
  renderTrigger?: (label: string, open: () => void, flash: number) => ReactNode;
}) {
  const { colors, font } = useT();
  const [open, setOpen] = useState(false);
  const [flash, setFlash] = useState(0);
  const label =
    mode === 'date' ? dateLabel(value) : mode === 'time' ? formatISTTime(value) : `${dateLabel(value)}, ${formatISTTime(value)}`;
  const text = display ?? (prefix ? `${prefix} ${label}` : label);
  const ic = (icon ?? (mode === 'time' ? 'clock-outline' : 'calendar-blank-outline')) as Icon;
  const fg = variant === 'link' ? colors.primary : colors.ink;
  return (
    <>
      {renderTrigger ? renderTrigger(label, () => setOpen(true), flash) : (
        <TouchableRipple
          accessibilityRole="button"
          borderless
          onPress={() => setOpen(true)}
          style={[styles.pill, variant === 'pill' && { borderColor: colors.outline, borderWidth: 1, backgroundColor: colors.surface }]}
        >
          <View style={styles.row}>
            <MaterialCommunityIcons name={ic} size={18} color={fg} />
            <FlashText flash={flash} color={fg} style={{ fontSize: 14, fontFamily: font.semibold }}>{text}</FlashText>
            {variant === 'pill' && <MaterialCommunityIcons name="chevron-down" size={16} color={fg} />}
          </View>
        </TouchableRipple>
      )}
      <WhenPicker
        visible={open}
        mode={mode}
        value={value}
        title={title}
        max={mode === 'time' ? undefined : (max ?? new Date())}
        onDismiss={() => setOpen(false)}
        onConfirm={(d) => { setOpen(false); setFlash((n) => n + 1); onChange(d); }}
      />
    </>
  );
}

const styles = StyleSheet.create({
  pill: { alignSelf: 'flex-start', height: 40, paddingHorizontal: 14, borderRadius: 999, justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
});
