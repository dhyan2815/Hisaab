import { Stack } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, StyleSheet, View } from 'react-native';
import { Button, Dialog, IconButton, List, Portal, Text, TextInput, useTheme } from 'react-native-paper';
import { softDeleteFavorite, updateFavorite, type Favorite } from '../../src/db/repo/favorites';
import { presetName } from '../../src/i18n';
import { formatINR } from '../../src/lib/money';
import { byId, useDb, useLiveCategories, useLiveFavorites, useLivePaymentModes } from '../../src/state/DbProvider';
import { haptic } from '../../src/ui/haptics';

export default function FavoritesScreen() {
  const { t } = useTranslation();
  const theme = useTheme();
  const { db } = useDb();
  const favs = useLiveFavorites();
  const cats = byId(useLiveCategories());
  const modes = byId(useLivePaymentModes());
  const [editing, setEditing] = useState<Favorite | null>(null);
  const [label, setLabel] = useState('');

  const rename = () => {
    if (!editing || !label.trim()) return;
    updateFavorite(db, editing.id, { label });
    setEditing(null);
  };

  return (
    <View style={[styles.screen, { backgroundColor: theme.colors.background }]}>
      <Stack.Screen options={{ title: t('favorites.title') }} />
      {/* ponytail: FlatList, favorites are a handful of templates, never >30 */}
      <FlatList
        data={favs}
        keyExtractor={(f) => f.id}
        ListEmptyComponent={<Text style={styles.empty}>{t('favorites.empty')}</Text>}
        renderItem={({ item: f }) => {
          const cat = cats.get(f.categoryId);
          const mode = modes.get(f.paymentModeId);
          return (
            <List.Item
              title={`${f.label} · ${formatINR(f.amountPaise)}`}
              description={[cat && presetName('category', cat), mode && presetName('paymentMode', mode)].filter(Boolean).join(' · ')}
              left={(p) => <List.Icon {...p} icon={cat?.icon ?? 'star'} />}
              onPress={() => { setEditing(f); setLabel(f.label); }}
              right={() => (
                <IconButton
                  icon="delete-outline"
                  accessibilityLabel={t('favorites.delete')}
                  onPress={() => { softDeleteFavorite(db, f.id); haptic('medium'); }}
                />
              )}
            />
          );
        }}
      />
      <Portal>
        <Dialog visible={!!editing} onDismiss={() => setEditing(null)}>
          <Dialog.Title>{t('favorites.rename')}</Dialog.Title>
          <Dialog.Content>
            <TextInput label={t('favorites.label')} value={label} onChangeText={setLabel} maxLength={40} autoFocus />
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setEditing(null)}>{t('common.cancel')}</Button>
            <Button onPress={rename} disabled={!label.trim()}>{t('common.save')}</Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  empty: { textAlign: 'center', padding: 32 },
});
