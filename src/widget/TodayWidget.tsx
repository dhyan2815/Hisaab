import { FlexWidget, TextWidget } from 'react-native-android-widget';
import { formatINR } from '../lib/money';
import { PALETTE } from '../theme/tokens';

/**
 * S35. Home-screen widgets can't read the Paper theme, so the Midnight Ledger token values are
 * used directly; `dark` comes from the app's theme setting (or the system) when it renders.
 */
export function TodayWidget({ todayOut, monthOut, todayLabel, monthLabel, addLabel, dark, split }: {
  todayOut: number; monthOut: number; todayLabel: string; monthLabel: string; addLabel: string; dark: boolean;
  /** Cash vs Online line (#19), e.g. "Cash ₹1,200.00 · Online ₹8,400.00"; absent when tracking is off. */
  split?: string;
}) {
  const p = dark ? PALETTE.dark : PALETTE.light;
  const stat = (label: string, rupees: number) => (
    <FlexWidget style={{ flexDirection: 'column', marginRight: 18 }}>
      <TextWidget text={label} style={{ fontSize: 12, color: p.muted }} />
      <TextWidget text={formatINR(rupees)} style={{ fontSize: 18, color: p.ink, fontWeight: '700', marginTop: 4 }} />
    </FlexWidget>
  );
  return (
    <FlexWidget
      clickAction="OPEN_APP"
      style={{
        height: 'match_parent', width: 'match_parent', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
        backgroundColor: p.surface as `#${string}`, borderRadius: 22, paddingLeft: 18, paddingRight: 10,
      }}
    >
      <FlexWidget style={{ flexDirection: 'column' }}>
        <FlexWidget style={{ flexDirection: 'row' }}>
          {stat(todayLabel, todayOut)}
          {stat(monthLabel, monthOut)}
        </FlexWidget>
        {split ? <TextWidget text={split} style={{ fontSize: 12, color: p.muted, marginTop: 4 }} /> : null}
      </FlexWidget>
      <FlexWidget
        clickAction="OPEN_URI"
        clickActionData={{ uri: 'hisaab://add' }}
        style={{ backgroundColor: p.fab as `#${string}`, borderRadius: 22, paddingHorizontal: 14, height: 44, justifyContent: 'center' }}
      >
        <TextWidget text={`+ ${addLabel}`} style={{ fontSize: 15, color: p.onFab as `#${string}`, fontWeight: '700' }} />
      </FlexWidget>
    </FlexWidget>
  );
}
