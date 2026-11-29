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
export const Keypad = memo(function Keypad({ onKey }: { onKey: (k: KeypadKey) => void }) {
  const { colors, font } = useT();
  return (
    <View style={styles.grid}>
      {ROWS.map((row) => (
        <View key={row.join('')} style={styles.row}>
          {row.map((k) => (
            <Pressable
              key={k}
              style={({ pressed }) => [styles.key, pressed && { backgroundColor: colors.container, opacity: 0.6 }]}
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
});
