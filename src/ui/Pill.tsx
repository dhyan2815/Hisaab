import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { memo } from 'react';
import { Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { Text, TouchableRipple } from 'react-native-paper';
import { useT } from '../theme/theme';
import { RADIUS } from '../theme/tokens';

type Icon = keyof typeof MaterialCommunityIcons.glyphMap;

/** Midnight Ledger chip: 36 dp pill, filled primary when selected, container + outline otherwise. */
export const Pill = memo(function Pill({ label, icon, selected = false, onPress, onClose, closeLabel = 'Clear', style }: {
  label: string; icon?: string; selected?: boolean; onPress?: () => void; onClose?: () => void; closeLabel?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors, font } = useT();
  const fg = selected ? colors.onPrimary : colors.ink;
  return (
    <TouchableRipple
      // Web renders this role as <button>, which can't hold the ✕ button.
      accessibilityRole={Platform.OS === 'web' && onClose ? undefined : 'button'}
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
        {/* Shrinks before the ✕ does, so a long label never pushes the close button out. */}
        <Text numberOfLines={1} style={{ flexShrink: 1, color: fg, fontSize: 14, fontFamily: font.semibold }}>{label}</Text>
        {onClose && (
          <MaterialCommunityIcons name="close" size={16} color={fg} onPress={onClose} accessibilityRole="button"
            accessibilityLabel={closeLabel} hitSlop={{ top: 10, bottom: 10, left: 6, right: 10 }} />
        )}
      </View>
    </TouchableRipple>
  );
});

const styles = StyleSheet.create({
  pill: { height: 36, paddingLeft: 10, paddingRight: 14, borderRadius: RADIUS.chip, borderWidth: 1, justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
});
