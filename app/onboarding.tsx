import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, SegmentedButtons, Text, useTheme } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BalanceForm } from '../src/components/BalanceForm';
import { DateTimeButton } from '../src/components/DateTimeButton';
import { updateSettings, type SettingsPatch } from '../src/db/repo/settings';
import type { Language } from '../src/i18n';
import { istDateTime, toISTDate, toISTHourMinute } from '../src/lib/dates';
import { useDb, useLiveSettings } from '../src/state/DbProvider';

/** 3 steps: language → track balance? (+ opening balance) → reminder time. */
export default function Onboarding() {
  const { t } = useTranslation();
  const theme = useTheme();
  const { db, userId } = useDb();
  const s = useLiveSettings();
  const [step, setStep] = useState(0);
  const [trackBalance, setTrackBalance] = useState(false);
  const today = toISTDate(new Date());
  const save = (patch: SettingsPatch) => { updateSettings(db, userId, patch); };

  const finish = (patch: SettingsPatch = {}) => {
    save({ ...patch, onboarded: 1 });
    router.replace('/');
  };

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: theme.colors.background }]}>
      <ScrollView contentContainerStyle={styles.body}>
        <Text variant="labelLarge">{t('onboarding.step', { n: step + 1, total: 3 })}</Text>
        {step === 0 && (
          <>
            <Text variant="headlineMedium">{t('onboarding.language')}</Text>
            <SegmentedButtons
              value={s.language}
              onValueChange={(v) => save({ language: v as Language })}
              buttons={[{ value: 'en', label: 'English' }, { value: 'gu', label: 'ગુજરાતી' }]}
            />
            <Button mode="contained" onPress={() => setStep(1)}>{t('onboarding.next')}</Button>
          </>
        )}
        {step === 1 && !trackBalance && (
          <>
            <Text variant="headlineMedium">{t('onboarding.trackBalance')}</Text>
            <Text variant="bodyMedium">{t('onboarding.trackBalanceHint')}</Text>
            <View style={styles.row}>
              <Button mode="outlined" style={styles.flex} onPress={() => { save({ balanceEnabled: 0 }); setStep(2); }}>{t('onboarding.no')}</Button>
              <Button mode="contained" style={styles.flex} onPress={() => setTrackBalance(true)}>{t('onboarding.yes')}</Button>
            </View>
          </>
        )}
        {step === 1 && trackBalance && (
          <BalanceForm
            initialPaise={0}
            initialDate={today}
            saveLabel={t('onboarding.next')}
            onSave={(paise, date) => {
              save({ balanceEnabled: 1, openingBalancePaise: paise, balanceStartDate: date });
              setStep(2);
            }}
          />
        )}
        {step === 2 && (
          <>
            <Text variant="headlineMedium">{t('onboarding.reminder')}</Text>
            <Text variant="bodyMedium">{t('onboarding.reminderHint')}</Text>
            <DateTimeButton
              mode="time"
              value={istDateTime(today, s.reminderTime)}
              onChange={(d) => save({ reminderTime: toISTHourMinute(d) })}
            />
            <View style={styles.row}>
              <Button mode="outlined" style={styles.flex} onPress={() => finish({ reminderTime: '21:30' })}>{t('onboarding.skip')}</Button>
              <Button mode="contained" style={styles.flex} onPress={() => finish()}>{t('onboarding.done')}</Button>
            </View>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  body: { padding: 24, gap: 16 },
  row: { flexDirection: 'row', gap: 12 },
  flex: { flex: 1 },
});
