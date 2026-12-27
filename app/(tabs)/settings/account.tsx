import { ScrollView } from 'react-native';
import { AccountSection } from '../../../src/components/AccountSection';
import { BackupStatus } from '../../../src/components/BackupStatus';
import { DeleteDataSection } from '../../../src/components/DeleteDataSection';
import { useT } from '../../../src/theme/theme';
import { useBarScroll, useTabBarSpace } from '../../../src/ui/barScroll';

/** Settings → the passbook card: name, email and phone (when signed in), the backup, sign out and delete. */
export default function AccountScreen() {
  const { colors } = useT();
  const barScroll = useBarScroll();
  const space = useTabBarSpace();
  return (
    <ScrollView style={{ backgroundColor: colors.background }} {...barScroll} contentContainerStyle={{ paddingBottom: space }}>
      <AccountSection />
      <BackupStatus />
      <DeleteDataSection />
    </ScrollView>
  );
}
