import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { Text, TouchableRipple } from 'react-native-paper';
import type { ReactNode } from 'react';
import type { Language } from '../i18n';
import { useT, type ThemePref } from '../theme/theme';
import { FONTS, PALETTE, RADIUS } from '../theme/tokens';
import { haptic } from '../ui/haptics';

/** One choice drawn as a small picture of what it does. */
function Choice({ on, label, onPress, children }: { on: boolean; label: string; onPress: () => void; children: ReactNode }) {
  const { colors } = useT();
  return (
    <TouchableRipple
      borderless
      accessibilityRole="radio"
      accessibilityState={{ selected: on }}
      accessibilityLabel={label}
      onPress={() => {
        if (on) return;
        haptic('selection');
        onPress();
      }}
      style={[styles.choice, { borderColor: on ? colors.primary : colors.outline }]}
    >
      <View style={styles.in}>{children}</View>
    </TouchableRipple>
  );
}

/** A tiny page in that theme's own colours, whatever theme is on now. */
function MiniPage({ look }: { look: 'light' | 'dark' }) {
  const p = PALETTE[look];
  return (
    <View style={[styles.mini, { backgroundColor: p.ground, borderColor: p.outline }]}>
      <View style={[styles.miniCard, { backgroundColor: p.primary }]} />
      <View style={[styles.miniLine, { backgroundColor: p.outline }]} />
      <View style={[styles.miniLine, { backgroundColor: p.outline }]} />
    </View>
  );
}

const THEMES = [['system', 'settings.themeSystem'], ['light', 'settings.themeLight'], ['dark', 'settings.themeDark']] as const;

export function ThemeCards({ value, onChange }: { value: string; onChange: (v: ThemePref) => void }) {
  const { t } = useTranslation();
  const { colors, font } = useT();
  return (
    <View accessibilityRole="radiogroup" style={styles.row}>
      {THEMES.map(([v, key]) => (
        <Choice key={v} on={value === v} label={t(key)} onPress={() => onChange(v)}>
          <View style={styles.pages}>
            {v !== 'dark' && <MiniPage look="light" />}
            {v !== 'light' && <MiniPage look="dark" />}
          </View>
          <Text style={[styles.label, { color: colors.ink, fontFamily: font.semibold }]}>{t(key)}</Text>
        </Choice>
      ))}
    </View>
  );
}

const LANGS = [['en', 'English', 'Aa'], ['gu', 'ગુજરાતી', 'અ']] as const;

/** Each language in its own letters and font, so it can be found from either. */
export function LanguageCards({ value, onChange }: { value: string; onChange: (v: Language) => void }) {
  const { t } = useTranslation();
  const { colors } = useT();
  return (
    <View accessibilityRole="radiogroup" style={styles.row}>
      {LANGS.map(([v, name, letters]) => (
        <Choice key={v} on={value === v} label={name} onPress={() => onChange(v)}>
          <Text style={{ color: colors.primary, fontFamily: FONTS[v].semibold, fontSize: 30, lineHeight: 42 }}>{letters}</Text>
          <Text style={[styles.label, { color: colors.ink, fontFamily: FONTS[v].semibold }]}>{name}</Text>
          <Text style={[styles.sample, { color: colors.muted, fontFamily: FONTS[v].regular }]}>{t('settings.sample', { lng: v })}</Text>
        </Choice>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 10 },
  choice: { flex: 1, minWidth: 0, borderRadius: RADIUS.card, borderWidth: 2 },
  in: { alignItems: 'center', gap: 6, padding: 10 },
  pages: { flexDirection: 'row', alignSelf: 'stretch', gap: 4 },
  mini: { flex: 1, height: 72, gap: 6, padding: 7, borderRadius: 10, borderWidth: 1 },
  miniCard: { height: 22, borderRadius: 6 },
  miniLine: { height: 8, borderRadius: 4 },
  label: { fontSize: 14, lineHeight: 20, textAlign: 'center' },
  sample: { fontSize: 12, lineHeight: 17, textAlign: 'center' },
});
