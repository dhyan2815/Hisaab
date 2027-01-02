import { BlurView, type BlurViewProps } from 'expo-blur';
import { Platform, StyleSheet, View } from 'react-native';
import { useT } from '../theme/theme';

/** The see-through fill of the floating bars: blur, then 90% glass. Fills its parent, corners rounded to `radius`. */
export function Glass({ radius, target }: { radius: number; target?: BlurViewProps['blurTarget'] }) {
  const { colors, dark } = useT();
  const round = [StyleSheet.absoluteFill, { borderRadius: radius, overflow: 'hidden' as const }];
  // Android below 12 can't blur cheaply, so the bars are solid there. A bar with no target (TabBar) is 90% without blur on 12+.
  const solid = Platform.OS === 'android' && Number(Platform.Version) < 31;
  // Android can only blur a target it is given.
  const blur = !solid && (Platform.OS !== 'android' || !!target);
  return (
    <View pointerEvents="none" style={round}>
      {blur && (
        <BlurView blurTarget={target} blurMethod="dimezisBlurViewSdk31Plus" tint={dark ? 'dark' : 'light'}
          intensity={28} blurReductionFactor={2} style={round} />
      )}
      {/* The top highlight sits on the fill: on a parent, the fill would paint over it. */}
      <View style={[round, { backgroundColor: solid ? colors.glass : `${colors.glass}E6`, boxShadow: 'inset 0px 1px 0px rgba(255,255,255,0.12)' }]} />
    </View>
  );
}
