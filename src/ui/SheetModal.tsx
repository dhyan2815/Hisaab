import { BottomSheetModal, type BottomSheetModalProps } from '@gorhom/bottom-sheet';
import { forwardRef, useRef, useState, type RefObject } from 'react';
import { useBackHandler } from './useBackHandler';

/** Every bottom sheet in the app. Android Back closes it, from the moment it starts to open until it has closed (#111). */
export const SheetModal = forwardRef<BottomSheetModal, BottomSheetModalProps>(function SheetModal(
  { onAnimate, onChange, onDismiss, ...props }, ref,
) {
  // Handed to the library as it is: its provider reads `ref.current` to stack and close sheets,
  // so a callback ref or a copied handle would break it. Callers pass a ref object.
  const own = useRef<BottomSheetModal>(null);
  const sheet = (ref ?? own) as RefObject<BottomSheetModal | null>;
  const [open, setOpen] = useState(false);
  // A sheet stacked on another starts later, so it closes first.
  useBackHandler(open, () => sheet.current?.dismiss());
  return (
    <BottomSheetModal
      {...props}
      ref={sheet}
      // onAnimate fires as the sheet starts to move; onChange only once it has come to rest. A closing sheet keeps
      // Back until it is really closed: one caught mid-close and dragged back up reports neither, so it would stay
      // open with Back going to the page behind it.
      onAnimate={(...a) => { if (a[1] >= 0) setOpen(true); onAnimate?.(...a); }}
      onChange={(...a) => { setOpen(a[0] >= 0); onChange?.(...a); }}
      onDismiss={() => { setOpen(false); onDismiss?.(); }}
    />
  );
});
