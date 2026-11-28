import { FlexWidget, TextWidget } from 'react-native-android-widget';
import { formatINR } from '../lib/money';

// Home-screen widgets can't read the Paper theme; brand colours match the launcher icon.
const BG = '#2B2A6E';
const FG = '#FFFFFF';
const MUTED = '#C9C8F0';

export function TodayWidget({ todayOut, monthOut, todayLabel, monthLabel, addLabel }: {
  todayOut: number; monthOut: number; todayLabel: string; monthLabel: string; addLabel: string;
}) {
  const stat = (label: string, paise: number) => (
    <FlexWidget style={{ flexDirection: 'column', marginRight: 16 }}>
      <TextWidget text={label} style={{ fontSize: 12, color: MUTED }} />
      <TextWidget text={formatINR(paise)} style={{ fontSize: 18, color: FG, fontWeight: '700' }} />
    </FlexWidget>
  );
  return (
    <FlexWidget
      clickAction="OPEN_APP"
      style={{ height: 'match_parent', width: 'match_parent', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: BG, borderRadius: 20, paddingHorizontal: 16 }}
    >
      <FlexWidget style={{ flexDirection: 'row' }}>
        {stat(todayLabel, todayOut)}
        {stat(monthLabel, monthOut)}
      </FlexWidget>
      <FlexWidget
        clickAction="OPEN_URI"
        clickActionData={{ uri: 'hisaab://add' }}
        style={{ backgroundColor: FG, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 8 }}
      >
        <TextWidget text={`+ ${addLabel}`} style={{ fontSize: 14, color: BG, fontWeight: '700' }} />
      </FlexWidget>
    </FlexWidget>
  );
}
