import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { memo, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { Text, TouchableRipple } from 'react-native-paper';
import { useT } from '../theme/theme';
import { avatarColors } from '../ui/avatar';

type Icon = keyof typeof MaterialCommunityIcons.glyphMap;

/**
 * Categories / Payment modes row (#19): avatar, name (tap to edit), ⋮⋮ drag handle. Screen readers can't drag,
 * so the row offers "Move up" / "Move down" actions instead.
 */
export const ManageRow = memo(function ManageRow({ name, icon, color, handle, onEdit, onMove, first, last }: {
  name: string; icon: string; color?: string; handle: ReactNode;
  onEdit: () => void; onMove: (dir: -1 | 1) => void; first: boolean; last: boolean;
}) {
  const { t } = useTranslation();
  const { colors, font, dark } = useT();
  const av = color ? avatarColors(color, dark) : { bg: `${colors.primary}24`, fg: colors.primary };
  const actions = [
    ...(first ? [] : [{ name: 'moveUp', label: t('manage.moveUp') }]),
    ...(last ? [] : [{ name: 'moveDown', label: t('manage.moveDown') }]),
  ];
  return (
    <View style={styles.row}>
      <TouchableRipple
        accessibilityRole="button"
        accessibilityActions={actions}
        onAccessibilityAction={(e) => onMove(e.nativeEvent.actionName === 'moveUp' ? -1 : 1)}
        onPress={onEdit}
        style={styles.main}
      >
        <View style={styles.mainIn}>
          <View style={[styles.avatar, { backgroundColor: av.bg }]}>
            <MaterialCommunityIcons name={icon as Icon} size={20} color={av.fg} />
          </View>
          <Text numberOfLines={1} style={[styles.flex, { color: colors.ink, fontFamily: font.semibold, fontSize: 16 }]}>{name}</Text>
        </View>
      </TouchableRipple>
      {handle}
    </View>
  );
});

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', paddingRight: 4 },
  main: { flex: 1, paddingVertical: 8, paddingLeft: 16 },
  mainIn: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1, minWidth: 0 },
});
