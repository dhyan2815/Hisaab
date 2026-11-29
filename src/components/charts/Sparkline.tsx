import { memo, useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

const H = 44;

/** Home: spending over the last N days as one primary line, dot on today. */
export const Sparkline = memo(function Sparkline({ values, color, label }: { values: number[]; color: string; label: string }) {
  const [w, setW] = useState(0);
  const max = Math.max(...values, 1);
  const step = values.length > 1 ? w / (values.length - 1) : 0;
  const pts = values.map((v, i) => [i * step, H - 4 - (v / max) * (H - 8)] as const);
  const d = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
  const last = pts[pts.length - 1];
  return (
    <View style={{ height: H }} onLayout={(e) => setW(e.nativeEvent.layout.width)} accessible accessibilityLabel={label}>
      {w > 0 && last && (
        <Svg width={w} height={H}>
          <Path d={d} stroke={color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" fill="none" />
          <Circle cx={Math.min(last[0], w - 4)} cy={last[1]} r={4} fill={color} />
        </Svg>
      )}
    </View>
  );
});
