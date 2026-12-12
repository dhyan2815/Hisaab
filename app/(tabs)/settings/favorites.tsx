import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Stack } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useDialogFrame } from '../../../src/ui/keyboard';
import { Button, Dialog, IconButton, Portal, Text, TouchableRipple } from 'react-native-paper';
import { softDeleteFavorite, updateFavorite, type Favorite } from '../../../src/db/repo/favorites';
import { presetName } from '../../../src/i18n';
import { formatINR } from '../../../src/lib/money';
import { byId, useDb, useLiveCategoriesWithDeleted, useLiveFavorites, useLivePaymentModesWithDeleted } from '../../../src/state/DbProvider';
import { useT } from '../../../src/theme/theme';
import { RADIUS } from '../../../src/theme/tokens';
import { avatarColors } from '../../../src/ui/avatar';
import { Field, Group } from '../../../src/ui/Group';
import { haptic } from '../../../src/ui/haptics';
import { LedgerEmpty } from '../../../src/ui/LedgerEmpty';

type Icon = keyof typeof MaterialCommunityIcons.glyphMap;

export default function FavoritesScreen() {
  const { t } = useTranslation();
  const { colors, font, dark } = useT();
  const frame = useDialogFrame(); // lift above the keyboard and cap the height (edge-to-edge)
  const { db } = useDb();
  const favs = useLiveFavorites();
  // A favorite whose category or mode was deleted still shows its name here, so it can be edited or removed (#19).
  const cats = byId(useLiveCategoriesWithDeleted());
  const modes = byId(useLivePaymentModesWithDeleted());
  const [editing, setEditing] = useState<Favorite | null>(null);
  const [label, setLabel] = useState('');

  const rename = () => {
    if (!editing || !label.trim()) return;
    updateFavorite(db, editing.id, { label });
    setEditing(null);
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <Stack.Screen options={{ title: t('favorites.title') }} />
      {/* ponytail: plain map, favorites are a handful of templates, never >30 */}
      <ScrollView contentContainerStyle={styles.body}>
        {favs.length === 0 ? <LedgerEmpty title={t('favorites.empty')} /> : (
          <Group style={styles.group}>
            {favs.map((f) => {
              const cat = cats.get(f.categoryId);
              const mode = modes.get(f.paymentModeId);
              const av = avatarColors(cat?.color ?? colors.primary, dark);
              return (
                <View key={f.id} style={styles.row}>
                  <TouchableRipple accessibilityRole="button" onPress={() => { setEditing(f); setLabel(f.label); }} style={styles.main}>
                    <View style={styles.mainIn}>
                      <View style={[styles.avatar, { backgroundColor: av.bg }]}>
                        <MaterialCommunityIcons name={(cat?.icon ?? 'star') as Icon} size={20} color={av.fg} />
                      </View>
                      <View style={styles.flex}>
                        <Text numberOfLines={1} style={{ color: colors.ink, fontFamily: font.semibold, fontSize: 16 }}>{`${f.label} · ${formatINR(f.amountRupees)}`}</Text>
                        <Text numberOfLines={1} style={{ color: colors.muted, fontFamily: font.regular, fontSize: 13 }}>
                          {[cat && presetName('category', cat), mode && presetName('paymentMode', mode)].filter(Boolean).join(' · ')}
                        </Text>
                      </View>
                    </View>
                  </TouchableRipple>
                  <IconButton
                    icon="trash-can-outline"
                    iconColor={colors.muted}
                    accessibilityLabel={t('favorites.delete')}
                    onPress={() => { softDeleteFavorite(db, f.id); haptic('medium'); }}
                  />
                </View>
              );
            })}
          </Group>
        )}
        <View style={[styles.tip, { backgroundColor: colors.primaryContainer }]}>
          <MaterialCommunityIcons name="star-outline" size={20} color={colors.onPrimaryContainer} />
          <Text style={[styles.flex, { color: colors.onPrimaryContainer, fontFamily: font.medium, fontSize: 13 }]}>{t('favorites.tip')}</Text>
        </View>
      </ScrollView>
      <Portal>
        <Dialog visible={!!editing} onDismiss={() => setEditing(null)} style={[styles.dialog, frame, { borderColor: colors.hairline }]}>
          <Dialog.Title>{t('favorites.rename')}</Dialog.Title>
          <Dialog.Content>
            <Field label={t('favorites.label')} value={label} onChangeText={setLabel} maxLength={40} autoFocus />
            <Text style={[styles.count, { color: colors.muted, fontFamily: font.num.medium }]}>{`${label.length}/40`}</Text>
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setEditing(null)}>{t('common.cancel')}</Button>
            <Button mode="contained" style={{ borderRadius: RADIUS.button }} onPress={rename} disabled={!label.trim()}>{t('common.save')}</Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  body: { paddingBottom: 32 },
  group: { marginTop: 4 },
  row: { flexDirection: 'row', alignItems: 'center', paddingRight: 4 },
  main: { flex: 1, paddingVertical: 10, paddingLeft: 16 },
  mainIn: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1, minWidth: 0 },
  tip: { flexDirection: 'row', alignItems: 'center', gap: 10, margin: 16, padding: 14, borderRadius: RADIUS.card },
  dialog: { borderRadius: RADIUS.card, borderWidth: 1 },
  count: { fontSize: 12, textAlign: 'right', marginTop: 6 },
});
