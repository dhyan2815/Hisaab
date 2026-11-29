import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { IconButton, Text, TouchableRipple } from 'react-native-paper';
import { useT } from '../theme/theme';
import { avatarColors } from '../ui/avatar';

type Icon = keyof typeof MaterialCommunityIcons.glyphMap;

/** Categories / Payment modes row: avatar, name (tap to edit), move up / down, hide. */
export const ManageRow = memo(function ManageRow({ name, icon, color, hidden, first, last, onEdit, onMove, onToggleHidden }: {
  name: string; icon: string; color?: string; hidden: boolean; first: boolean; last: boolean;
  onEdit: () => void; onMove: (dir: -1 | 1) => void; onToggleHidden: () => void;
}) {
  const { t } = useTranslation();
  const { colors, font, dark } = useT();
  const av = color ? avatarColors(color, dark) : { bg: `${colors.primary}24`, fg: colors.primary };
  return (
    <View style={[styles.row, hidden && styles.dim]}>
      <TouchableRipple accessibilityRole="button" onPress={onEdit} style={styles.main}>
        <View style={styles.mainIn}>
          <View style={[styles.avatar, { backgroundColor: av.bg }]}>
            <MaterialCommunityIcons name={icon as Icon} size={20} color={av.fg} />
          </View>
          <View style={styles.flex}>
            <Text numberOfLines={1} style={{ color: colors.ink, fontFamily: font.semibold, fontSize: 16 }}>{name}</Text>
            {hidden && <Text style={{ color: colors.muted, fontFamily: font.regular, fontSize: 13 }}>{t('manage.hiddenHint')}</Text>}
          </View>
        </View>
      </TouchableRipple>
      <IconButton icon="arrow-up" size={20} iconColor={colors.muted} disabled={first} accessibilityLabel={t('manage.moveUp')} onPress={() => onMove(-1)} />
      <IconButton icon="arrow-down" size={20} iconColor={colors.muted} disabled={last} accessibilityLabel={t('manage.moveDown')} onPress={() => onMove(1)} />
      <IconButton
        icon={hidden ? 'eye-off-outline' : 'eye-outline'}
        size={20}
        iconColor={colors.ink}
        accessibilityLabel={hidden ? t('manage.show') : t('manage.hide')}
        onPress={onToggleHidden}
      />
    </View>
  );
});

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', paddingRight: 4 },
  dim: { opacity: 0.6 },
  main: { flex: 1, paddingVertical: 8, paddingLeft: 16 },
  mainIn: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1, minWidth: 0 },
});
