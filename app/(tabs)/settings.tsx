import type { BottomSheetModal } from '@gorhom/bottom-sheet';
import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useCallback, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useDialogFrame } from '../../src/ui/keyboard';
import { DialogBody } from '../../src/ui/DialogBody';
import { Dialog, Portal, Snackbar, Text } from 'react-native-paper';
import { BalanceForm } from '../../src/components/BalanceForm';
import { LanguageCards, ThemeCards } from '../../src/components/LookCards';
import { PassbookCard } from '../../src/components/PassbookCard';
import { PotSetup } from '../../src/components/PotSetup';
import { SettingsTiles } from '../../src/components/SettingsTiles';
import { WalletCard } from '../../src/components/WalletCard';
import { balanceMode, carryOpening, computeBalance, computePotBalances, potNow, potOpenings, potSetupPatch, potsFromNow } from '../../src/domain/balance';
import { listEntries } from '../../src/db/repo/entries';
import { potOf, type Pot } from '../../src/domain/pots';
import { paymentModes } from '../../src/db/schema';
import { ThemedSwitch } from '../../src/components/ThemedSwitch';
import { updateSettings, type SettingsPatch } from '../../src/db/repo/settings';
import { dateLabel, presetName } from '../../src/i18n';
import { istDateTime, toISTDate } from '../../src/lib/dates';
import { formatBalance } from '../../src/lib/money';
import {
  NO_ENTRIES, useDb, useLivePaymentModes, useLivePaymentModesWithDeleted, useLiveSettings, useLiveSums,
} from '../../src/state/DbProvider';
import { useT } from '../../src/theme/theme';
import { RADIUS } from '../../src/theme/tokens';
import { useBarScroll, useTabBarSpace } from '../../src/ui/barScroll';
import { Group, Row } from '../../src/ui/Group';
import { Rise } from '../../src/ui/Rise';
import { TitledSheet } from '../../src/ui/TitledSheet';

const THEME_NAME = { system: 'settings.themeSystem', light: 'settings.themeLight', dark: 'settings.themeDark' } as const;
const BALANCE_NAME = { off: 'settings.balanceOff', one: 'settings.balanceOne', split: 'settings.balanceSplit' } as const;

/** You and your backup, then the four pages as tiles that show how things stand, then what Home, the theme and the language are set to. */
export default function SettingsScreen() {
  const { t } = useTranslation();
  const { colors, font } = useT();
  const frame = useDialogFrame(); // lift above the keyboard and cap the height (edge-to-edge)
  const { db, userId } = useDb();
  const s = useLiveSettings();
  const barScroll = useBarScroll();
  const space = useTabBarSpace();
  const modes = useLivePaymentModes();
  const balanceSheet = useRef<BottomSheetModal>(null);
  const themeSheet = useRef<BottomSheetModal>(null);
  const languageSheet = useRef<BottomSheetModal>(null);
  const [editBalance, setEditBalance] = useState(false);
  const [editPots, setEditPots] = useState(false);
  const [saved, setSaved] = useState('');
  const save = (patch: SettingsPatch) => { updateSettings(db, userId, patch); };
  const today = toISTDate(new Date());

  const pots = useMemo(() => potOpenings(s), [s]);
  // What Cash and Online hold now, for the row and the screen it opens. Not needed → a filter that matches nothing.
  const allModes = useLivePaymentModesWithDeleted();
  const mode = balanceMode(s);
  const sums = useLiveSums(mode !== 'off' || editPots ? {} : NO_ENTRIES);
  const now = useMemo(() => potNow(s, allModes, sums), [s, allModes, sums]);
  const potBalances = useMemo(() => (pots ? computePotBalances(pots, allModes, sums) : null), [pots, allModes, sums]);
  const modeNames = (p: Pot) => modes.filter((m) => potOf(m) === p).map((m) => presetName('paymentMode', m));
  // Turning on the second of Track balance / Cash & online always asks for both amounts; cancel leaves it off (#19).
  // The questions take the whole screen, so the sheet they were asked from goes first, and comes back once they are answered or cancelled.
  const askPots = () => { balanceSheet.current?.dismiss(); setEditPots(true); };
  const askBalance = () => { balanceSheet.current?.dismiss(); setEditBalance(true); };
  const backToSheet = () => { setEditPots(false); setEditBalance(false); balanceSheet.current?.present(); };
  const togglePots = (on: boolean) => {
    if (on && s.balanceEnabled) askPots();
    else if (!on && pots) {
      // Back to one balance: carry today's Cash + Online total so Home's number doesn't jump.
      const all = listEntries(db);
      const { total } = computePotBalances(pots, db.select().from(paymentModes).all(), all);
      save({ potsEnabled: 0, openingBalanceRupees: carryOpening(total, all), balanceStartDate: today });
    } else save({ potsEnabled: on ? 1 : 0 });
  };

  const toggleBalance = (on: boolean) => {
    if (on && s.potsEnabled) askPots();
    else if (on && !s.balanceStartDate) askBalance(); // first time: ask for opening balance
    else save({ balanceEnabled: on ? 1 : 0 });
  };

  const openAccount = useCallback(() => router.push('/settings/account'), []);
  /** What the setting is now, before its chevron. */
  const value = (text: string) => <Text style={[styles.value, { color: colors.muted, fontFamily: font.semibold }]}>{text}</Text>;

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView {...barScroll} contentContainerStyle={{ paddingBottom: space }}>
        <Rise><PassbookCard onOpen={openAccount} /></Rise>
        <Rise step={1}><SettingsTiles /></Rise>
        <Rise step={2}>
          <Group style={styles.now}>
            <Row icon="scale-balance" title={t('settings.homeBalance')} right={value(t(BALANCE_NAME[mode]))} onPress={() => balanceSheet.current?.present()} />
            <Row icon="theme-light-dark" title={t('settings.theme')} right={value(t(THEME_NAME[s.theme as keyof typeof THEME_NAME]))} onPress={() => themeSheet.current?.present()} />
            <Row icon="translate" title={t('settings.language')} right={value(s.language === 'gu' ? 'ગુજરાતી' : 'English')} onPress={() => languageSheet.current?.present()} />
          </Group>
        </Rise>
        <Text style={[styles.version, { color: colors.muted, fontFamily: font.medium }]}>{`Hisaab ${Constants.expoConfig?.version ?? ''}`}</Text>

        <TitledSheet ref={balanceSheet} title={t('settings.homeBalance')}>
          {mode === 'off' ? (
            <View style={[styles.hidden, { borderColor: colors.outline }]}>
              <Text style={{ color: colors.muted, fontFamily: font.medium, fontSize: 13 }}>{t('settings.balanceHidden')}</Text>
            </View>
          ) : <WalletCard balance={potBalances ? potBalances.total : computeBalance(s.openingBalanceRupees, sums)} pots={potBalances} />}
          <Group style={styles.inSheet}>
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
                subtitle={t('settings.balanceFrom', { amount: formatBalance(s.openingBalanceRupees), date: dateLabel(istDateTime(s.balanceStartDate, '12:00')) })}
                onPress={askBalance}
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
                subtitle={pots && now
                  ? t('settings.potBalancesSub', { cash: formatBalance(now.cash), online: formatBalance(now.online) })
                  : t('settings.potBalancesNotSet')}
                onPress={askPots}
              />
            )}
          </Group>
        </TitledSheet>
        <TitledSheet ref={themeSheet} title={t('settings.theme')}>
          <ThemeCards value={s.theme} onChange={(theme) => save({ theme })} />
        </TitledSheet>
        <TitledSheet ref={languageSheet} title={t('settings.language')}>
          <LanguageCards value={s.language} onChange={(language) => save({ language })} />
        </TitledSheet>
        <PotSetup
          visible={editPots}
          current={now}
          onHome={!!pots}
          modes={{ online: modeNames('online'), cash: modeNames('cash') }}
          onDismiss={backToSheet}
          onSave={(typed) => {
            // Read again rather than use what is on screen: a sync may have just added entries.
            const every = db.select().from(paymentModes).all();
            const all = listEntries(db);
            const o = potsFromNow(typed, s, every, all, today);
            save(potSetupPatch(o));
            backToSheet();
            setSaved(t('pots.saved', { amount: formatBalance(computePotBalances(o, every, all).total) }));
          }}
        />
        <Portal>
          <Dialog visible={editBalance} onDismiss={backToSheet} style={[styles.dialog, frame, { borderColor: colors.hairline }]}>
            <Dialog.Title>{t('settings.editBalance')}</Dialog.Title>
            <DialogBody>
              <BalanceForm
                initialRupees={s.openingBalanceRupees}
                initialDate={s.balanceStartDate ?? today}
                saveLabel={t('common.save')}
                onCancel={backToSheet}
                onSave={(rupees, date) => {
                  save({ balanceEnabled: 1, openingBalanceRupees: rupees, balanceStartDate: date });
                  backToSheet();
                }}
              />
            </DialogBody>
          </Dialog>
        </Portal>
      </ScrollView>
      {/* In a portal, so it shows above the balance sheet that has just come back. */}
      <Portal>
        <Snackbar wrapperStyle={{ bottom: space, paddingBottom: 0 }} visible={!!saved} onDismiss={() => setSaved('')} duration={3000}>{saved}</Snackbar>
      </Portal>
    </View>
  );
}

const styles = StyleSheet.create({
  now: { marginTop: 14 },
  value: { flexShrink: 1, fontSize: 14, textAlign: 'right' },
  inSheet: { paddingHorizontal: 0, marginTop: 0 },
  hidden: { alignItems: 'center', justifyContent: 'center', minHeight: 64, borderRadius: RADIUS.card, borderWidth: 1.5, borderStyle: 'dashed' },
  version: { textAlign: 'center', fontSize: 12, marginTop: 24 },
  dialog: { borderRadius: RADIUS.card, borderWidth: 1 },
});
