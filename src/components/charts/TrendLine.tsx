import { memo, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Mask, Path, Rect, Stop } from 'react-native-svg';
import { useT } from '../../theme/theme';
import { WALLET } from '../../theme/tokens';

const HEIGHT = 52;
/** The highest and lowest a point can sit. Room above for the dot's halo. */
const TOP = 8;
const BOTTOM = 43;
/** The line ends here, under the last digit of the amount above. */
const RIGHT = 20;
/** The height stands for at least this share of the latest value, so a small change looks small. */
const MIN_SPAN = 0.1;

const round = (n: number) => Math.round(n * 10) / 10;

/** Smooth, but level at every point, so the curve never passes a real value. */
function curve(values: number[], width: number) {
  const low = Math.min(...values);
  const high = Math.max(...values);
  const middle = (low + high) / 2;
  const span = Math.max(high - low, Math.abs(values[values.length - 1]) * MIN_SPAN);
  // Centred on the data; a span of 0 (nothing but zeros) is a flat line in the middle too.
  const y = (v: number) => round((TOP + BOTTOM) / 2 - (span && ((v - middle) / span) * (BOTTOM - TOP)));
  const step = (width - RIGHT) / Math.max(1, values.length - 1);
  const points = values.map((v, i) => [round(i * step), y(v)]);
  const d = points.slice(1).reduce((path, [x, y], i) => {
    const [px, py] = points[i];
    const mid = round((px + x) / 2);
    return `${path} C${mid},${py} ${mid},${y} ${x},${y}`;
  }, `M${points[0].join(',')}`);
  return { d, end: points[points.length - 1] };
}

/** The balance over time as a soft line with a dot on today. It shows the shape only, so screen readers skip it. */
export const TrendLine = memo(function TrendLine({ values, negative }: { values: number[]; negative: boolean }) {
  const { colors } = useT();
  const [width, setWidth] = useState(0);
  const line = useMemo(() => (width > RIGHT && values.length ? curve(values, width) : null), [values, width]);
  const stroke = negative ? colors.expense : colors.muted;
  const fill = negative ? colors.expense : WALLET.online[0];
  return (
    <View testID="trend" aria-hidden importantForAccessibility="no-hide-descendants" pointerEvents="none" style={styles.box}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {line && (
        <Svg width={width} height={HEIGHT}>
          <Defs>
            <LinearGradient id="trend-fill" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={fill} stopOpacity={0.42} />
              <Stop offset="1" stopColor={fill} stopOpacity={0} />
            </LinearGradient>
            {/* Fades the fill out by the dot, so it has no hard edge there. */}
            <LinearGradient id="trend-fade" x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0.6" stopColor="#fff" stopOpacity={1} />
              <Stop offset="0.94" stopColor="#fff" stopOpacity={0} />
            </LinearGradient>
            <Mask id="trend-mask">
              <Rect width={width} height={HEIGHT} fill="url(#trend-fade)" />
            </Mask>
          </Defs>
          <Path d={`${line.d} H${width} V${HEIGHT} H0 Z`} fill="url(#trend-fill)" mask="url(#trend-mask)" />
          <Path testID="trend-line" d={line.d} fill="none" stroke={stroke} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
          <Circle cx={line.end[0]} cy={line.end[1]} r={7} fill={fill} opacity={0.4} />
          <Circle cx={line.end[0]} cy={line.end[1]} r={3.5} fill={colors.ink} />
        </Svg>
      )}
    </View>
  );
});

const styles = StyleSheet.create({ box: { height: HEIGHT } });
