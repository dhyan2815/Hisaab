import type { ReactNode } from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { Dialog } from 'react-native-paper';

/**
 * Drop-in for `Dialog.Content` when the body can outgrow the space above the keyboard. It shrinks
 * with the dialog (see `useDialogFrame`) and scrolls, so the title and the action buttons stay on screen.
 */
export function DialogBody({ children }: { children: ReactNode }) {
  return (
    <Dialog.ScrollArea style={styles.area}>
      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
        {children}
      </ScrollView>
    </Dialog.ScrollArea>
  );
}

const styles = StyleSheet.create({
  area: { paddingHorizontal: 0, borderColor: 'transparent' },
  body: { paddingHorizontal: 24, paddingBottom: 8 },
});
