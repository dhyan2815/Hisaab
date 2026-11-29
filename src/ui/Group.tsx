import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Children, Fragment, type ReactNode } from 'react';
import { StyleSheet, TextInput, View, type StyleProp, type TextInputProps, type ViewStyle } from 'react-native';
import { Text, TouchableRipple } from 'react-native-paper';
import { useT } from '../theme/theme';
import { RADIUS } from '../theme/tokens';

type Icon = keyof typeof MaterialCommunityIcons.glyphMap;

/** Settings-style group: muted heading, then rows in one surface card split by hairlines. */
export function Group({ title, children, style }: { title?: string; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { colors, font } = useT();
  const kids = Children.toArray(children).filter(Boolean);
  return (
    <View style={[styles.group, style]}>
      {title && <Text accessibilityRole="header" style={[styles.heading, { color: colors.muted, fontFamily: font.bold }]}>{title}</Text>}
      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.hairline }]}>
        {kids.map((k, i) => (
          <Fragment key={i}>
            {i > 0 && <View style={[styles.sep, { backgroundColor: colors.hairline }]} />}
            {k}
          </Fragment>
        ))}
      </View>
    </View>
  );
}

/** Round tinted icon: primary (default), income or expense tone, or a category colour. */
export function IconTile({ icon, tone = 'primary', color, size = 36 }: { icon: string; tone?: 'primary' | 'income' | 'expense'; color?: string; size?: number }) {
  const { colors } = useT();
  const c = color ?? (tone === 'income' ? colors.income : tone === 'expense' ? colors.expense : colors.primary);
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: `${c}24` }}>
      <MaterialCommunityIcons name={icon as Icon} size={20} color={c} />
    </View>
  );
}

/** 58 dp row: icon tile, title + optional subtitle, right accessory or chevron. */
export function Row({ icon, tone, title, subtitle, right, value, onPress, chevron = !!onPress, danger }: {
  icon?: string; tone?: 'primary' | 'income' | 'expense'; title: string; subtitle?: string; right?: ReactNode; value?: string;
  onPress?: () => void; chevron?: boolean; danger?: boolean;
}) {
  const { colors, font } = useT();
  const body = (
    <View style={styles.row}>
      {icon && <IconTile icon={icon} tone={danger ? 'expense' : tone} />}
      <View style={styles.mid}>
        <Text style={[styles.title, { color: danger ? colors.expense : colors.ink, fontFamily: font.semibold }]}>{title}</Text>
        {subtitle && <Text style={[styles.sub, { color: colors.muted, fontFamily: font.regular }]}>{subtitle}</Text>}
      </View>
      {value && <Text style={{ color: colors.muted, fontFamily: font.num.semibold, fontSize: 14 }}>{value}</Text>}
      {right}
      {chevron && !danger && <MaterialCommunityIcons name="chevron-right" size={20} color={colors.muted} />}
    </View>
  );
  return onPress ? <TouchableRipple accessibilityRole="button" onPress={onPress}>{body}</TouchableRipple> : body;
}

/** Labelled 52 dp input on the ground colour with an optional ₹ prefix. */
export function Field({ label, prefix, error, style, ...input }: TextInputProps & { label?: string; prefix?: string; error?: boolean; style?: StyleProp<ViewStyle> }) {
  const { colors, font } = useT();
  return (
    <View style={[styles.field, style]}>
      {label && <Text style={{ color: colors.muted, fontFamily: font.semibold, fontSize: 13 }}>{label}</Text>}
      <View style={[styles.box, { borderColor: error ? colors.expense : colors.outline, backgroundColor: colors.background }]}>
        {prefix && <Text style={{ color: colors.muted, fontFamily: font.semibold, fontSize: 16 }}>{prefix}</Text>}
        <TextInput
          placeholderTextColor={colors.muted}
          accessibilityLabel={label}
          {...input}
          style={[styles.input, { color: colors.ink, fontFamily: font.medium }]}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  group: { paddingHorizontal: 16, marginTop: 18 },
  heading: { fontSize: 13, letterSpacing: 0.5, marginLeft: 4, marginBottom: 8 },
  card: { borderRadius: RADIUS.card, borderWidth: 1, overflow: 'hidden' },
  sep: { height: StyleSheet.hairlineWidth },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 58, paddingVertical: 10, paddingHorizontal: 16 },
  mid: { flex: 1, minWidth: 0 },
  title: { fontSize: 16, lineHeight: 20 },
  sub: { fontSize: 13, lineHeight: 17, marginTop: 3 },
  field: { gap: 6 },
  box: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 52, paddingHorizontal: 14, borderRadius: RADIUS.button, borderWidth: 1.5 },
  input: { flex: 1, fontSize: 16, padding: 0 },
});
