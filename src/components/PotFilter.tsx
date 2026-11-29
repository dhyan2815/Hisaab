import { useTranslation } from 'react-i18next';
import type { StyleProp, ViewStyle } from 'react-native';
import type { Pot } from '../domain/pots';
import { Segmented } from '../ui/Segmented';

export type PotChoice = Pot | 'all';

/** All / Cash / Online (#19). Callers render it only when cash/online tracking is on. */
export function PotFilter({ value, onChange, style }: { value: PotChoice | ''; onChange: (p: PotChoice) => void; style?: StyleProp<ViewStyle> }) {
  const { t } = useTranslation();
  return (
    <Segmented
      value={value}
      onValueChange={(v) => onChange(v as PotChoice)}
      style={style}
      buttons={[
        { value: 'all', label: t('pots.all'), icon: 'check' },
        { value: 'cash', label: t('pots.cash'), icon: 'cash' },
        { value: 'online', label: t('pots.online'), icon: 'bank' },
      ]}
    />
  );
}
