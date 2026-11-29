import { FlexWidget, TextWidget } from 'react-native-android-widget';
import { formatINR } from '../lib/money';
import { PALETTE } from '../theme/tokens';

/**
 * S35. Home-screen widgets can't read the Paper theme, so the Midnight Ledger token values are
 * used directly; `dark` comes from the app's theme setting (or the system) when it renders.
 */
export function TodayWidget({ todayOut, monthOut, todayLabel, monthLabel, addLabel, dark }: {
  todayOut: number; monthOut: number; todayLabel: string; monthLabel: string; addLabel: string; dark: boolean;
}) {
  const p = dark ? PALETTE.dark : PALETTE.light;
  const stat = (label: string, paise: number) => (
    <FlexWidget style={{ flexDirection: 'column', marginRight: 18 }}>
      <TextWidget text={label} style={{ fontSize: 12, color: p.muted }} />
      <TextWidget text={formatINR(paise)} style={{ fontSize: 18, color: p.ink, fontWeight: '700', marginTop: 4 }} />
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
      <FlexWidget style={{ flexDirection: 'row' }}>
        {stat(todayLabel, todayOut)}
        {stat(monthLabel, monthOut)}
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
