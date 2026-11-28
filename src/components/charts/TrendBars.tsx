import { useWindowDimensions } from 'react-native';
import { BarChart } from 'react-native-gifted-charts';
import { useTheme } from 'react-native-paper';
import type { Money } from '../../domain/reports';
import { formatINRWhole } from '../../lib/money';
import { useAppColors } from '../../theme/theme';
import { MOTION, useMotion } from '../../ui/motion';

export type TrendPoint = Money & { label: string };

/**
 * Daily: one expense bar per day. Monthly: income + expense pair per month.
 * Bar heights are rupees as floats — display only, never fed back into money math.
 */
export function TrendBars({ points, paired }: { points: TrendPoint[]; paired: boolean }) {
  const theme = useTheme();
  const colors = useAppColors();
  const { duration, reduce } = useMotion();
  const { width } = useWindowDimensions();

  const chartWidth = width - 96;
  const slots = paired ? points.length * 2 : points.length;
  const barWidth = Math.max(4, Math.min(24, chartWidth / slots - 4));

  const data = paired
    ? points.flatMap((p) => [
      { value: p.inPaise / 100, frontColor: colors.income, label: p.label, spacing: 2 },
      { value: p.outPaise / 100, frontColor: colors.expense },
    ])
    : points.map((p) => ({ value: p.outPaise / 100, frontColor: colors.expense, label: p.label }));

  return (
    <BarChart
      key={`${paired}-${points.length}`} // re-run grow-in when the range changes
      data={data}
      width={chartWidth}
      height={180}
      barWidth={barWidth}
      spacing={paired ? barWidth : 4}
      initialSpacing={4}
      noOfSections={4}
      isAnimated={!reduce}
      animationDuration={duration(MOTION.slow)}
      hideRules
      yAxisThickness={0}
      xAxisColor={theme.colors.outlineVariant}
      yAxisTextStyle={{ color: theme.colors.onSurfaceVariant, fontSize: 10 }}
      xAxisLabelTextStyle={{ color: theme.colors.onSurfaceVariant, fontSize: 10 }}
      formatYLabel={(v: string) => formatINRWhole(Math.round(Number(v) * 100))}
      yAxisLabelWidth={56}
    />
  );
}
