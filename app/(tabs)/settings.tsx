import Constants from 'expo-constants';
import { router, type Href } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useKeyboardInset } from '../../src/ui/keyboard';
import { Dialog, Portal, Text } from 'react-native-paper';
import { AccountSection } from '../../src/components/AccountSection';
import { BalanceForm } from '../../src/components/BalanceForm';
import { PotSetupDialog } from '../../src/components/PotSetupDialog';
import { carryOpening, computePotBalances, potOpenings, potSetupInitial, potSetupPatch } from '../../src/domain/balance';
import { listEntries } from '../../src/db/repo/entries';
import { listTransfers } from '../../src/db/repo/transfers';
import { paymentModes } from '../../src/db/schema';
import { DateTimeButton } from '../../src/components/DateTimeButton';
import { DeleteDataSection } from '../../src/components/DeleteDataSection';
import { ThemedSwitch } from '../../src/components/ThemedSwitch';
import { updateSettings, type SettingsPatch } from '../../src/db/repo/settings';
import type { Language } from '../../src/i18n';
import { formatISTDate, formatISTTime, istDateTime, toISTDate, toISTHourMinute } from '../../src/lib/dates';
import { formatINR } from '../../src/lib/money';
import { useDb, useLiveBudgets, useLiveCategories, useLiveFavorites, useLivePaymentModes, useLiveSettings } from '../../src/state/DbProvider';
import { syncNow, useSync } from '../../src/sync/useSync';
import { useT, type ThemePref } from '../../src/theme/theme';
import { RADIUS } from '../../src/theme/tokens';
import { Group, Row } from '../../src/ui/Group';
import { Segmented } from '../../src/ui/Segmented';

const SYNC_ICON = { idle: 'cloud-check-outline', syncing: 'cloud-sync-outline', offline: 'cloud-off-outline', error: 'cloud-alert-outline' } as const;

export default function SettingsScreen() {
  const { t } = useTranslation();
  const { colors, font } = useT();
  const kb = useKeyboardInset(); // lift above the keyboard (edge-to-edge)
  const { db, userId } = useDb();
  const s = useLiveSettings();
  const cats = useLiveCategories();
  const modes = useLivePaymentModes();
  const budgets = useLiveBudgets();
  const favs = useLiveFavorites();
  const [editBalance, setEditBalance] = useState(false);
  const [editPots, setEditPots] = useState(false);
  const save = (patch: SettingsPatch) => { updateSettings(db, userId, patch); };
  const today = toISTDate(new Date());

  const pots = potOpenings(s);
  // Turning on the second of Track balance / Cash & online always asks for both amounts; cancel leaves it off (#19).
  const togglePots = (on: boolean) => {
    if (on && s.balanceEnabled) setEditPots(true);
    else if (!on && pots) {
      // Back to one balance: carry today's Cash + Online total so Home's number doesn't jump.
      const from = [pots.cashStartDate, pots.onlineStartDate].sort()[0];
      const { total } = computePotBalances(pots, db.select().from(paymentModes).all(), listEntries(db, { from }), listTransfers(db, { from }));
      save({ potsEnabled: 0, openingBalanceRupees: carryOpening(total, today, listEntries(db, { from: today })), balanceStartDate: today });
    } else save({ potsEnabled: on ? 1 : 0 });
  };

  const toggleBalance = (on: boolean) => {
    if (on && s.potsEnabled) setEditPots(true);
    else if (on && !s.balanceStartDate) setEditBalance(true); // first time: ask for opening balance
    else save({ balanceEnabled: on ? 1 : 0 });
  };

  const catBudgets = budgets.filter((b) => b.categoryId !== null).length;
  const hasOverall = budgets.some((b) => b.categoryId === null);
  const links: { title: string; icon: string; href: Href; sub: string }[] = [
    {
      title: 'manage.categories', icon: 'shape-outline', href: '/settings/categories',
      sub: t('settings.catCount', { expense: cats.filter((c) => c.type === 'expense').length, income: cats.filter((c) => c.type === 'income').length }),
    },
    {
      title: 'manage.paymentModes', icon: 'wallet-outline', href: '/settings/payment-modes',
      sub: t('settings.modeCount', { count: modes.length }),
    },
    {
      title: 'budgets.title', icon: 'target', href: '/settings/budgets',
      sub: !budgets.length ? t('budgets.noLimit') : hasOverall ? t('settings.budgetOverallPlus', { count: catBudgets }) : t('settings.budgetCount', { count: catBudgets }),
    },
    { title: 'favorites.title', icon: 'star-outline', href: '/settings/favorites', sub: t('settings.favCount', { count: favs.length }) },
    { title: 'export.title', icon: 'tray-arrow-up', href: '/settings/export', sub: 'CSV · Excel · PDF' },
  ];

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.background }} contentContainerStyle={styles.body}>
      <Group title={t('settings.balance')}>
        <Row
          icon="scale-balance"
          title={t('settings.trackBalance')}
          subtitle={t('settings.trackBalanceHint')}
          right={<ThemedSwitch accessibilityLabel={t('settings.trackBalance')} value={!!s.balanceEnabled} onValueChange={toggleBalance} />}
        />
        {/* With pots on, Home's balance is Cash + Online, so the single opening would edit nothing visible. */}
        {!!s.balanceEnabled && s.balanceStartDate && !s.potsEnabled && (
          <Row
            icon="pencil-outline"
            title={t('settings.editBalance')}
            subtitle={t('settings.balanceFrom', { amount: formatINR(s.openingBalanceRupees), date: formatISTDate(istDateTime(s.balanceStartDate, '12:00')) })}
            onPress={() => setEditBalance(true)}
          />
        )}
        <Row
          icon="wallet-outline"
          title={t('settings.trackPots')}
          subtitle={t('settings.trackPotsHint')}
          right={<ThemedSwitch accessibilityLabel={t('settings.trackPots')} value={!!s.potsEnabled} onValueChange={togglePots} />}
        />
        {!!s.potsEnabled && !!s.balanceEnabled && (
          <Row
            icon="pencil-outline"
            title={t('settings.potBalances')}
            subtitle={pots ? t('settings.potBalancesSub', {
              cash: formatINR(pots.cashOpeningRupees), cashDate: formatISTDate(istDateTime(pots.cashStartDate, '12:00')),
              online: formatINR(pots.onlineOpeningRupees), onlineDate: formatISTDate(istDateTime(pots.onlineStartDate, '12:00')),
            }) : t('settings.potBalancesNotSet')}
            onPress={() => setEditPots(true)}
          />
        )}
      </Group>
      <Group title={t('settings.notifications')}>
        <Row
          icon="bell-outline"
          title={t('settings.dailyReminder')}
          subtitle={t('reminder.body')}
          right={<ThemedSwitch accessibilityLabel={t('settings.dailyReminder')} value={!!s.reminderEnabled} onValueChange={(on) => save({ reminderEnabled: on ? 1 : 0 })} />}
        />
        {!!s.reminderEnabled && (
          <DateTimeButton
            mode="time"
            title={t('settings.reminderTime')}
            value={istDateTime(today, s.reminderTime)}
            onChange={(d) => save({ reminderTime: toISTHourMinute(d) })}
            renderTrigger={(label, open) => <Row icon="clock-outline" title={t('settings.reminderTime')} value={label} onPress={open} />}
          />
        )}
        <Row
          icon="calendar-month-outline"
          title={t('settings.monthlySummary')}
          subtitle={t('settings.monthlySummaryHint')}
          right={<ThemedSwitch accessibilityLabel={t('settings.monthlySummary')} value={!!s.summaryEnabled} onValueChange={(on) => save({ summaryEnabled: on ? 1 : 0 })} />}
        />
      </Group>
      <Group title={t('settings.manage')}>
        {links.map((l) => <Row key={l.title} icon={l.icon} title={t(l.title)} subtitle={l.sub} onPress={() => router.push(l.href)} />)}
      </Group>
      <AccountSection />
      <BackupStatus />
      <Group title={t('settings.theme')}>
        <View style={styles.pad}>
          <Segmented
            value={s.theme}
            onValueChange={(v) => save({ theme: v as ThemePref })}
            buttons={[
              { value: 'system', label: t('settings.themeSystem'), icon: 'check' },
              { value: 'light', label: t('settings.themeLight'), icon: 'check' },
              { value: 'dark', label: t('settings.themeDark'), icon: 'check' },
            ]}
          />
        </View>
      </Group>
      <Group title={t('settings.language')}>
        <View style={styles.pad}>
          <Segmented
            value={s.language}
            onValueChange={(v) => save({ language: v as Language })}
            buttons={[{ value: 'en', label: 'English', icon: 'check' }, { value: 'gu', label: 'ગુજરાતી', icon: 'check' }]}
          />
        </View>
      </Group>
      <DeleteDataSection />
      <Text style={[styles.version, { color: colors.muted, fontFamily: font.medium }]}>{`Hisaab ${Constants.expoConfig?.version ?? ''}`}</Text>

      <PotSetupDialog
        visible={editPots}
        initial={potSetupInitial(s, today)}
        onDismiss={() => setEditPots(false)}
        onSave={(o) => {
          save(potSetupPatch(o));
          setEditPots(false);
        }}
      />
      <Portal>
        <Dialog visible={editBalance} onDismiss={() => setEditBalance(false)} style={[styles.dialog, { marginBottom: kb, borderColor: colors.hairline }]}>
          <Dialog.Title>{t('settings.editBalance')}</Dialog.Title>
          <Dialog.Content>
            <BalanceForm
              initialRupees={s.openingBalanceRupees}
              initialDate={s.balanceStartDate ?? today}
              saveLabel={t('common.save')}
              onCancel={() => setEditBalance(false)}
              onSave={(rupees, date) => {
                save({ balanceEnabled: 1, openingBalanceRupees: rupees, balanceStartDate: date });
                setEditBalance(false);
              }}
            />
          </Dialog.Content>
        </Dialog>
      </Portal>
    </ScrollView>
  );
}

function BackupStatus() {
  const { t } = useTranslation();
  const { status, lastSyncedAt } = useSync();
  const when = lastSyncedAt && new Date(lastSyncedAt);
  const text = status === 'idle'
    ? (when ? t('sync.idle', { when: `${formatISTDate(when)}, ${formatISTTime(when)}` }) : t('sync.never'))
    : t(`sync.${status}`);
  return (
    <Group title={t('sync.title')}>
      <Row
        icon={SYNC_ICON[status]}
        tone={status === 'error' ? 'expense' : status === 'idle' && when ? 'income' : 'primary'}
        title={text}
        subtitle={t('settings.backupNow')}
        chevron={false}
        onPress={() => void syncNow()}
      />
    </Group>
  );
}

const styles = StyleSheet.create({
  body: { paddingBottom: 32 },
  pad: { paddingHorizontal: 12, paddingVertical: 10 },
  version: { textAlign: 'center', fontSize: 12, marginTop: 24 },
  dialog: { borderRadius: RADIUS.card, borderWidth: 1 },
});
