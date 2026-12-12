import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useRef, useState, type ComponentRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Keyboard, ScrollView, StyleSheet, View } from 'react-native';
import { useDialogFrame } from '../ui/keyboard';
import { Button, Dialog, Portal, Text, TouchableRipple } from 'react-native-paper';
import type { Pot } from '../domain/pots';
import type { DeleteState } from '../domain/presets';
import { useT } from '../theme/theme';
import { RADIUS } from '../theme/tokens';
import { avatarColors } from '../ui/avatar';
import { Field } from '../ui/Group';
import { MOTION, EASE, useMotion } from '../ui/motion';
import { ALL_ICONS, collapsedItems, FIRST_ICONS, ICON_GROUPS, SWATCHES } from '../ui/presetPalette';
import Animated, { LinearTransition } from 'react-native-reanimated';
import { Segmented } from '../ui/Segmented';

type Icon = keyof typeof MaterialCommunityIcons.glyphMap;


export type ItemDraft = { name: string; icon: string; color?: string; pot?: Pot };

type Props = {
  title: string;
  initial: ItemDraft | null; // null = closed
  withColor: boolean;
  /** Which first-10 icons to lead with (#19). */
  kind: 'expense' | 'income' | 'paymentMode';
  /** Payment modes with Cash vs Online on (#19): pick the pot. */
  showPot?: boolean;
  /** Editing an existing row (#19): Delete is offered per `deleteState` (hidden for Other, disabled for the last mode). */
  onDelete?: () => void;
  deleteState?: DeleteState;
  onSave: (d: ItemDraft) => void;
  onDismiss: () => void;
};

/** Name + icon (+ colour) editor shared by Categories and Payment modes. */
export function EditItemDialog(props: Props) {
  const { colors } = useT();
  const frame = useDialogFrame(); // lift above the keyboard and cap the height (edge-to-edge)
  return (
    <Portal>
      <Dialog visible={!!props.initial} onDismiss={props.onDismiss} style={[styles.dialog, frame, { borderColor: colors.hairline }]}>
        {props.initial && <Body {...props} initial={props.initial} />}
      </Dialog>
    </Portal>
  );
}

function Body({ title, initial, withColor, kind, showPot, onDelete, deleteState = 'allowed', onSave, onDismiss }: Props & { initial: ItemDraft }) {
  const { t } = useTranslation();
  const { colors, font, dark } = useT();
  const [name, setName] = useState(initial.name);
  const [icon, setIcon] = useState(initial.icon);
  const [color, setColor] = useState(initial.color ?? SWATCHES[0]);
  const [pot, setPot] = useState<Pot>(initial.pot ?? 'online');
  const [moreColors, setMoreColors] = useState(false);
  const [moreIcons, setMoreIcons] = useState(false);
  const { duration } = useMotion();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  // Grids grow / shrink in place; instant with reduce motion.
  const layout = LinearTransition.duration(duration(MOTION.base)).easing(EASE);
  const lead = FIRST_ICONS[kind];
  const ordered = [...lead, ...ALL_ICONS.filter((i) => !lead.includes(i))];
  const iconBtn = (i: Icon) => {
    const on = i === icon;
    return (
      <TouchableRipple
        key={i}
        borderless
        accessibilityLabel={i}
        accessibilityState={{ selected: on }}
        onPress={() => setIcon(i)}
        style={[styles.iconBtn, { backgroundColor: on ? tint : colors.container }]}
      >
        <MaterialCommunityIcons name={i} size={22} color={on ? '#fff' : colors.ink} />
      </TouchableRipple>
    );
  };
  /** The "+" tile that reveals the rest (and "−" to fold back). */
  const more = (open: boolean, onPress: () => void, label: string, shape: object) => (
    <TouchableRipple borderless accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={[shape, styles.more, { borderColor: colors.outline }]}>
      <MaterialCommunityIcons name={open ? 'minus' : 'plus'} size={22} color={colors.ink} />
    </TouchableRipple>
  );
  // Payment modes have no colour: they use the primary colour everywhere.
  const tint = withColor ? color : colors.primary;
  const av = withColor ? avatarColors(color, dark) : { bg: `${colors.primary}24`, fg: colors.primary };
  const shown = name.trim() || t('manage.name');

  return (
    <>
      <Dialog.Title>{title}</Dialog.Title>
      <Dialog.ScrollArea style={styles.area}>
        <ScrollView ref={scroll} contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
          {/* Live preview of the list row and the Add-sheet chip. */}
          <View style={[styles.preview, { backgroundColor: colors.container }]}>
            <View style={[styles.avatar, { backgroundColor: av.bg }]}>
              <MaterialCommunityIcons name={icon as Icon} size={22} color={av.fg} />
            </View>
            <View style={styles.flex}>
              <Text numberOfLines={1} style={{ color: colors.ink, fontFamily: font.semibold, fontSize: 16 }}>{shown}</Text>
              <Text style={{ color: colors.muted, fontFamily: font.regular, fontSize: 13 }}>{t('manage.preview')}</Text>
            </View>
            <View style={[styles.chip, { backgroundColor: tint }]}>
              <MaterialCommunityIcons name={icon as Icon} size={16} color="#fff" />
              <Text numberOfLines={1} style={{ color: '#fff', fontFamily: font.semibold, fontSize: 13, maxWidth: 90 }}>{shown}</Text>
            </View>
          </View>
          <Field
            label={t('manage.name')}
            value={name}
            onChangeText={setName}
            maxLength={40}
            returnKeyType="done"
            onSubmitEditing={Keyboard.dismiss}
            onFocus={() => scroll.current?.scrollTo({ y: 0, animated: true })}
          />
          {showPot && (
            <>
              <Text style={[styles.label, { color: colors.ink, fontFamily: font.bold }]}>{t('manage.pot')}</Text>
              <Segmented
                value={pot}
                onValueChange={(v) => setPot(v as Pot)}
                buttons={[
                  { value: 'cash', label: t('pots.cash'), icon: 'cash' },
                  { value: 'online', label: t('pots.online'), icon: 'bank' },
                ]}
              />
            </>
          )}
          {withColor && (
            <>
              <Text style={[styles.label, { color: colors.ink, fontFamily: font.bold }]}>{t('manage.color')}</Text>
              <Animated.View layout={layout} style={styles.swatches}>
                {(moreColors ? SWATCHES : collapsedItems(SWATCHES, color)).map((c) => (
                  <TouchableRipple
                    key={c}
                    borderless
                    onPress={() => setColor(c)}
                    accessibilityLabel={`${t('manage.color')} ${c}`}
                    accessibilityState={{ selected: c === color }}
                    style={[styles.ring, { borderColor: c === color ? colors.ink : 'transparent' }]}
                  >
                    <View style={[styles.swatch, { backgroundColor: c }]} />
                  </TouchableRipple>
                ))}
                {more(moreColors, () => setMoreColors((v) => !v), t(moreColors ? 'manage.fewer' : 'manage.moreColors'), styles.ring)}
              </Animated.View>
            </>
          )}
          <Text style={[styles.label, { color: colors.ink, fontFamily: font.bold }]}>{t('manage.icon')}</Text>
          {moreIcons ? (
            <Animated.View layout={layout} style={styles.groups}>
              {ICON_GROUPS.map((g) => (
                <View key={g.group} style={styles.groupBlock}>
                  <Text style={{ color: colors.muted, fontFamily: font.semibold, fontSize: 12 }}>{t(`manage.iconGroup.${g.group}`)}</Text>
                  <View style={styles.icons}>{g.icons.map(iconBtn)}</View>
                </View>
              ))}
              {more(true, () => setMoreIcons(false), t('manage.fewer'), styles.iconBtn)}
            </Animated.View>
          ) : (
            <Animated.View layout={layout} style={styles.icons}>
              {collapsedItems(ordered, icon as Icon).map(iconBtn)}
              {more(false, () => setMoreIcons(true), t('manage.moreIcons'), styles.iconBtn)}
            </Animated.View>
          )}
        </ScrollView>
      </Dialog.ScrollArea>
      {onDelete && deleteState !== 'allowed' && (
        <Text style={[styles.hint, { color: colors.muted, fontFamily: font.regular }]}>
          {deleteState === 'other' ? t('manage.otherPermanent') : t('manage.lastMode')}
        </Text>
      )}
      <Dialog.Actions>
        {onDelete && deleteState !== 'other' && (
          <Button
            icon="trash-can-outline"
            textColor={colors.expense}
            disabled={deleteState === 'lastMode'}
            onPress={onDelete}
            style={styles.delete}
          >
            {t('manage.delete')}
          </Button>
        )}
        <Button onPress={onDismiss}>{t('common.cancel')}</Button>
        <Button
          mode="contained"
          style={{ borderRadius: RADIUS.button }}
          disabled={!name.trim()}
          onPress={() => onSave({ name, icon, ...(withColor && { color }), ...(showPot && { pot }) })}
        >
          {t('common.save')}
        </Button>
      </Dialog.Actions>
    </>
  );
}

const styles = StyleSheet.create({
  dialog: { borderRadius: RADIUS.card, borderWidth: 1 },
  area: { maxHeight: 480, paddingHorizontal: 0, borderColor: 'transparent' },
  body: { padding: 20, gap: 14 },
  flex: { flex: 1, minWidth: 0 },
  preview: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: RADIUS.card },
  avatar: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 32, paddingLeft: 8, paddingRight: 12, borderRadius: 999 },
  label: { fontSize: 14 },
  hint: { fontSize: 13, paddingHorizontal: 24, paddingTop: 8 },
  delete: { marginRight: 'auto' },
  swatches: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, justifyContent: 'space-between' },
  ring: { width: 46, height: 46, borderRadius: 23, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  swatch: { width: 36, height: 36, borderRadius: 18 },
  icons: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  groups: { gap: 12 },
  groupBlock: { gap: 6 },
  more: { borderWidth: 1, borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center' },
  iconBtn: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
});
