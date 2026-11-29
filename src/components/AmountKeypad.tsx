import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useT } from '../theme/theme';
import { RADIUS } from '../theme/tokens';
import { haptic } from '../ui/haptics';
import type { KeypadKey } from './keypad';

const ROWS: KeypadKey[][] = [
  ['1', '2', '3'],
  ['4', '5', '6'],
  ['7', '8', '9'],
  ['.', '0', 'back'],
];

/** Flat Midnight keys: Inter Tight 24, press dims to .6 on a container wash. */
/** `fill`: rows stretch to fill the parent's height (Add sheet) instead of fixed 54 dp keys. */
export const Keypad = memo(function Keypad({ onKey, fill = false }: { onKey: (k: KeypadKey) => void; fill?: boolean }) {
  const { colors, font } = useT();
  return (
    <View style={[styles.grid, fill && styles.flex]}>
      {ROWS.map((row) => (
        <View key={row.join('')} style={[styles.row, fill && styles.flex]}>
          {row.map((k) => (
            <Pressable
              key={k}
              style={({ pressed }) => [styles.key, fill && styles.keyFill, pressed && { backgroundColor: colors.container, opacity: 0.6 }]}
              accessibilityRole="button"
              accessibilityLabel={k === 'back' ? 'Backspace' : k}
              onPress={() => {
                haptic('selection');
                onKey(k);
              }}
            >
              {k === 'back' ? (
                <MaterialCommunityIcons name="backspace-outline" size={24} color={colors.ink} />
              ) : (
                <Text style={[styles.digit, { color: colors.ink, fontFamily: font.num.semibold }]}>{k}</Text>
              )}
            </Pressable>
          ))}
        </View>
      ))}
    </View>
  );
});

const styles = StyleSheet.create({
  grid: { gap: 8 },
  row: { flexDirection: 'row', gap: 8 },
  key: { flex: 1, height: 54, borderRadius: RADIUS.key, alignItems: 'center', justifyContent: 'center' },
  digit: { fontSize: 24 },
  flex: { flex: 1 },
  keyFill: { height: undefined, minHeight: 40 },
});
