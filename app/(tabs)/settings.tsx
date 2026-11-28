import { router, type Href } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Dialog, List, Portal, SegmentedButtons, useTheme } from 'react-native-paper';
import { ThemedSwitch } from '../../src/components/ThemedSwitch';
import { BalanceForm } from '../../src/components/BalanceForm';
import { DateTimeButton } from '../../src/components/DateTimeButton';
import { DeleteDataSection } from '../../src/components/DeleteDataSection';
import { updateSettings, type SettingsPatch } from '../../src/db/repo/settings';
import type { Language } from '../../src/i18n';
import { formatISTDate, formatISTTime, istDateTime, toISTDate, toISTHourMinute } from '../../src/lib/dates';
import { syncNow, useSync } from '../../src/sync/useSync';
import { formatINR } from '../../src/lib/money';
import { useDb, useLiveSettings } from '../../src/state/DbProvider';
import type { ThemePref } from '../../src/theme/theme';

const LINKS: { title: string; icon: string; href: Href }[] = [
  { title: 'manage.categories', icon: 'shape-outline', href: '/settings/categories' },
  { title: 'manage.paymentModes', icon: 'wallet-outline', href: '/settings/payment-modes' },
  { title: 'budgets.title', icon: 'chart-donut-variant', href: '/settings/budgets' },
  { title: 'favorites.title', icon: 'star-outline', href: '/settings/favorites' },
  { title: 'export.title', icon: 'export-variant', href: '/settings/export' },
];

export default function SettingsScreen() {
  const { t } = useTranslation();
  const theme = useTheme();
  const { db, userId } = useDb();
  const s = useLiveSettings();
  const [editBalance, setEditBalance] = useState(false);
  const save = (patch: SettingsPatch) => { updateSettings(db, userId, patch); };
  const today = toISTDate(new Date());

  const toggleBalance = (on: boolean) => {
    if (on && !s.balanceStartDate) setEditBalance(true); // first time: ask for opening balance
    else save({ balanceEnabled: on ? 1 : 0 });
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <List.Section title={t('settings.theme')}>
        <View style={styles.pad}>
          <SegmentedButtons
            value={s.theme}
            onValueChange={(v) => save({ theme: v as ThemePref })}
            buttons={[
              { value: 'system', label: t('settings.themeSystem') },
              { value: 'light', label: t('settings.themeLight') },
              { value: 'dark', label: t('settings.themeDark') },
            ]}
          />
        </View>
      </List.Section>
      <List.Section title={t('settings.language')}>
        <View style={styles.pad}>
          <SegmentedButtons
            value={s.language}
            onValueChange={(v) => save({ language: v as Language })}
            buttons={[{ value: 'en', label: 'English' }, { value: 'gu', label: 'ગુજરાતી' }]}
          />
        </View>
      </List.Section>
      <List.Section title={t('settings.balance')}>
        <List.Item
          title={t('settings.trackBalance')}
          right={() => <ThemedSwitch accessibilityLabel={t('settings.trackBalance')} value={!!s.balanceEnabled} onValueChange={toggleBalance} />}
        />
        {!!s.balanceEnabled && s.balanceStartDate && (
          <List.Item
            title={t('settings.editBalance')}
            description={t('settings.balanceFrom', {
              amount: formatINR(s.openingBalancePaise), date: formatISTDate(istDateTime(s.balanceStartDate, '12:00')),
            })}
            left={(p) => <List.Icon {...p} icon="pencil-outline" />}
            onPress={() => setEditBalance(true)}
          />
        )}
      </List.Section>
      <List.Section title={t('settings.notifications')}>
        <List.Item
          title={t('settings.dailyReminder')}
          right={() => <ThemedSwitch accessibilityLabel={t('settings.dailyReminder')} value={!!s.reminderEnabled} onValueChange={(on) => save({ reminderEnabled: on ? 1 : 0 })} />}
        />
        {!!s.reminderEnabled && (
          <View style={styles.pad}>
            <DateTimeButton
              mode="time"
              value={istDateTime(today, s.reminderTime)}
              onChange={(d) => save({ reminderTime: toISTHourMinute(d) })}
            />
          </View>
        )}
        <List.Item
          title={t('settings.monthlySummary')}
          right={() => <ThemedSwitch accessibilityLabel={t('settings.monthlySummary')} value={!!s.summaryEnabled} onValueChange={(on) => save({ summaryEnabled: on ? 1 : 0 })} />}
        />
      </List.Section>
      <List.Section title={t('settings.manage')}>
        {LINKS.map((l) => (
          <List.Item
            key={l.title}
            title={t(l.title)}
            left={(p) => <List.Icon {...p} icon={l.icon} />}
            right={(p) => <List.Icon {...p} icon="chevron-right" />}
            onPress={() => router.push(l.href)}
          />
        ))}
      </List.Section>
      <BackupStatus />
      <DeleteDataSection />

      <Portal>
        <Dialog visible={editBalance} onDismiss={() => setEditBalance(false)}>
          <Dialog.Title>{t('settings.editBalance')}</Dialog.Title>
          <Dialog.ScrollArea>
            <ScrollView contentContainerStyle={styles.dialog}>
              <BalanceForm
                initialPaise={s.openingBalancePaise}
                initialDate={s.balanceStartDate ?? today}
                saveLabel={t('common.save')}
                onSave={(paise, date) => {
                  save({ balanceEnabled: 1, openingBalancePaise: paise, balanceStartDate: date });
                  setEditBalance(false);
                }}
              />
            </ScrollView>
          </Dialog.ScrollArea>
        </Dialog>
      </Portal>
    </ScrollView>
  );
}

const SYNC_ICON = { idle: 'cloud-check-outline', syncing: 'cloud-sync-outline', offline: 'cloud-off-outline', error: 'cloud-alert-outline' } as const;

function BackupStatus() {
  const { t } = useTranslation();
  const { status, lastSyncedAt } = useSync();
  const when = lastSyncedAt && new Date(lastSyncedAt);
  const text = status === 'idle'
    ? (when ? t('sync.idle', { when: `${formatISTDate(when)}, ${formatISTTime(when)}` }) : t('sync.never'))
    : t(`sync.${status}`);
  return (
    <List.Section title={t('sync.title')}>
      <List.Item title={text} left={(p) => <List.Icon {...p} icon={SYNC_ICON[status]} />} onPress={() => void syncNow()} />
    </List.Section>
  );
}

const styles = StyleSheet.create({ pad: { paddingHorizontal: 16 }, dialog: { paddingVertical: 8 } });
