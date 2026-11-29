import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { Text, TouchableRipple } from 'react-native-paper';
import { useT } from '../theme/theme';
import { RADIUS } from '../theme/tokens';
import { haptic } from './haptics';

type Btn = { value: string; label: string; icon?: keyof typeof MaterialCommunityIcons.glyphMap };

/** Midnight Ledger segmented control: same props as Paper's SegmentedButtons. */
export function Segmented({ value, onValueChange, buttons, style }: {
  value: string; onValueChange: (v: string) => void; buttons: Btn[]; style?: StyleProp<ViewStyle>;
}) {
  const { colors, font } = useT();
  return (
    <View accessibilityRole="radiogroup" style={[styles.wrap, { backgroundColor: colors.container, borderColor: colors.hairline }, style]}>
      {buttons.map((b) => {
        const on = b.value === value;
        const fg = on ? colors.onPrimary : colors.ink;
        return (
          <TouchableRipple
            key={b.value}
            accessibilityRole="radio"
            accessibilityState={{ selected: on }}
            borderless
            style={[styles.btn, on && { backgroundColor: colors.primary }]}
            onPress={() => {
              if (on) return;
              haptic('selection');
              onValueChange(b.value);
            }}
          >
            <View style={styles.row}>
              {b.icon && on && <MaterialCommunityIcons name={b.icon} size={16} color={fg} />}
              <Text numberOfLines={1} style={{ color: fg, fontSize: 14, fontFamily: on ? font.bold : font.medium }}>{b.label}</Text>
            </View>
          </TouchableRipple>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', gap: 4, padding: 4, borderRadius: RADIUS.button, borderWidth: StyleSheet.hairlineWidth },
  btn: { flex: 1, height: 40, borderRadius: RADIUS.button, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
});
