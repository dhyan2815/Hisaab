import type { ComponentProps } from 'react';
import { Text } from 'react-native-paper';

/** One line that shrinks to its box instead of ending in "…". For amounts: money is never cut. */
export function FitText(props: ComponentProps<typeof Text>) {
  return <Text numberOfLines={1} adjustsFontSizeToFit {...props} />;
}
