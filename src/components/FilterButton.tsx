import { useTranslation } from 'react-i18next';
import { IconButton } from 'react-native-paper';
import { useT } from '../theme/theme';

/** Header filter icon (Home, Calendar): filled and blue while `count` filter parts are on. */
export function FilterButton({ count, onPress }: { count: number; onPress: () => void }) {
  const { t } = useTranslation();
  const { colors } = useT();
  return (
    <IconButton
      icon={count ? 'filter' : 'filter-outline'}
      iconColor={count ? colors.primary : colors.ink}
      accessibilityLabel={count ? t('search.filtersActive', { count }) : t('search.filters')}
      onPress={onPress}
    />
  );
}
