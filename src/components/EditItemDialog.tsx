import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, Dialog, IconButton, Portal, Text, TextInput, TouchableRipple, useTheme } from 'react-native-paper';

export const ICONS = [
  'silverware-fork-knife', 'food', 'coffee', 'cart', 'basket', 'gas-station', 'bus', 'train', 'car', 'motorbike',
  'airplane', 'taxi', 'home', 'lightbulb', 'water', 'flash', 'wifi', 'cellphone', 'television', 'shopping',
  'tshirt-crew', 'medical-bag', 'pill', 'dumbbell', 'school', 'book-open-variant', 'movie-open', 'music', 'gamepad-variant', 'bank',
  'gift', 'heart', 'paw', 'baby-carriage', 'face-woman-shimmer', 'hammer-wrench', 'briefcase', 'store', 'laptop', 'cash',
  'credit-card', 'wallet', 'qrcode', 'piggy-bank', 'percent', 'dots-horizontal',
] as const;

export const SWATCHES = [
  '#E53935', '#D81B60', '#8E24AA', '#5E35B1', '#3949AB', '#1E88E5',
  '#00ACC1', '#00897B', '#43A047', '#FDD835', '#FB8C00', '#6D4C41',
] as const;

export type ItemDraft = { name: string; icon: string; color?: string };

type Props = {
  title: string;
  initial: ItemDraft | null; // null = closed
  withColor: boolean;
  onSave: (d: ItemDraft) => void;
  onDismiss: () => void;
};

/** Name + icon (+ colour) editor shared by Categories and Payment modes. */
export function EditItemDialog(props: Props) {
  return (
    <Portal>
      <Dialog visible={!!props.initial} onDismiss={props.onDismiss}>
        {props.initial && <Body {...props} initial={props.initial} />}
      </Dialog>
    </Portal>
  );
}

function Body({ title, initial, withColor, onSave, onDismiss }: Props & { initial: ItemDraft }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const [name, setName] = useState(initial.name);
  const [icon, setIcon] = useState(initial.icon);
  const [color, setColor] = useState(initial.color ?? SWATCHES[0]);

  return (
    <>
      <Dialog.Title>{title}</Dialog.Title>
      <Dialog.ScrollArea style={styles.area}>
        <ScrollView contentContainerStyle={styles.body}>
          <TextInput mode="outlined" label={t('manage.name')} value={name} onChangeText={setName} maxLength={40} />
          {withColor && (
            <>
              <Text variant="labelLarge">{t('manage.color')}</Text>
              <View style={styles.wrap}>
                {SWATCHES.map((c) => (
                  <TouchableRipple
                    key={c}
                    onPress={() => setColor(c)}
                    accessibilityLabel={c}
                    accessibilityState={{ selected: c === color }}
                    style={[styles.swatch, { backgroundColor: c, borderColor: c === color ? theme.colors.onSurface : 'transparent' }]}
                  >
                    <View />
                  </TouchableRipple>
                ))}
              </View>
            </>
          )}
          <Text variant="labelLarge">{t('manage.icon')}</Text>
          <View style={styles.wrap}>
            {ICONS.map((i) => (
              <IconButton
                key={i}
                icon={i}
                accessibilityLabel={i}
                mode={i === icon ? 'contained' : undefined}
                iconColor={i === icon && withColor ? '#fff' : undefined}
                containerColor={i === icon && withColor ? color : undefined}
                onPress={() => setIcon(i)}
              />
            ))}
          </View>
        </ScrollView>
      </Dialog.ScrollArea>
      <Dialog.Actions>
        <Button onPress={onDismiss}>{t('common.cancel')}</Button>
        <Button disabled={!name.trim()} onPress={() => onSave({ name, icon, ...(withColor && { color }) })}>{t('common.save')}</Button>
      </Dialog.Actions>
    </>
  );
}

const styles = StyleSheet.create({
  area: { maxHeight: 460, paddingHorizontal: 0 },
  body: { padding: 16, gap: 12 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
  swatch: { width: 36, height: 36, borderRadius: 18, borderWidth: 3 },
});
