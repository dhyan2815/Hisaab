import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import { TouchableRipple, Text, useTheme } from 'react-native-paper';
import { haptic } from '../ui/haptics';
import type { KeypadKey } from './keypad';

const ROWS: KeypadKey[][] = [
  ['1', '2', '3'],
  ['4', '5', '6'],
  ['7', '8', '9'],
  ['.', '0', 'back'],
];

export const Keypad = memo(function Keypad({ onKey }: { onKey: (k: KeypadKey) => void }) {
  const theme = useTheme();
  return (
    <View>
      {ROWS.map((row) => (
        <View key={row.join('')} style={styles.row}>
          {row.map((k) => (
            <TouchableRipple
              key={k}
              style={[styles.key, { backgroundColor: theme.colors.surfaceVariant }]}
              borderless
              accessibilityLabel={k === 'back' ? 'Backspace' : k}
              onPress={() => {
                haptic('selection');
                onKey(k);
              }}
            >
              <Text variant="headlineSmall" style={{ color: theme.colors.onSurfaceVariant }}>{k === 'back' ? '⌫' : k}</Text>
            </TouchableRipple>
          ))}
        </View>
      ))}
    </View>
  );
});

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 8, marginBottom: 8 },
  key: { flex: 1, height: 52, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
});
