import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { memo } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { Text, TouchableRipple } from 'react-native-paper';
import { useT } from '../theme/theme';
import { RADIUS } from '../theme/tokens';

type Icon = keyof typeof MaterialCommunityIcons.glyphMap;

/** Midnight Ledger chip: 36 dp pill, filled primary when selected, container + outline otherwise. */
export const Pill = memo(function Pill({ label, icon, selected = false, onPress, onClose, style }: {
  label: string; icon?: string; selected?: boolean; onPress?: () => void; onClose?: () => void; style?: StyleProp<ViewStyle>;
}) {
  const { colors, font } = useT();
  const fg = selected ? colors.onPrimary : colors.ink;
  return (
    <TouchableRipple
      accessibilityRole="button"
      accessibilityState={{ selected }}
      borderless
      onPress={onPress}
      style={[
        styles.pill,
        { backgroundColor: selected ? colors.primary : colors.container, borderColor: selected ? colors.primary : colors.outline },
        style,
      ]}
    >
      <View style={styles.row}>
        {icon && <MaterialCommunityIcons name={icon as Icon} size={18} color={selected ? fg : colors.muted} />}
        <Text numberOfLines={1} style={{ color: fg, fontSize: 14, fontFamily: font.semibold }}>{label}</Text>
        {onClose && (
          <MaterialCommunityIcons name="close" size={16} color={fg} onPress={onClose} accessibilityLabel="Clear" />
        )}
      </View>
    </TouchableRipple>
  );
});

const styles = StyleSheet.create({
  pill: { height: 36, paddingLeft: 10, paddingRight: 14, borderRadius: RADIUS.chip, borderWidth: 1, justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
});
