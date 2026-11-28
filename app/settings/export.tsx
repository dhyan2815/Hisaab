import { Stack } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, Snackbar, Text, useTheme } from 'react-native-paper';
import { DateTimeButton } from '../../src/components/DateTimeButton';
import { listEntries } from '../../src/db/repo/entries';
import { categories, paymentModes } from '../../src/db/schema';
import { toCsv } from '../../src/export/csv';
import { exportLabels } from '../../src/export/labels';
import { toPdfHtml } from '../../src/export/pdf';
import { buildExportRows, summarize } from '../../src/export/rows';
import { exportFileName, shareFile, sharePdf } from '../../src/export/share';
import { toXlsxBase64 } from '../../src/export/xlsx';
import { formatISTDate, istDateTime, istMonthRange, toISTDate, toISTMonth } from '../../src/lib/dates';
import { useDb, useLiveSettings } from '../../src/state/DbProvider';

type Format = 'csv' | 'xlsx' | 'pdf';
const label = (ymd: string) => formatISTDate(istDateTime(ymd, '12:00'));

export default function ExportScreen() {
  const { t } = useTranslation();
  const theme = useTheme();
  const { db } = useDb();
  const { language } = useLiveSettings();
  const month = istMonthRange(toISTMonth(new Date()));
  const [from, setFrom] = useState(month.startDate);
  const [to, setTo] = useState(month.endDate);
  const [busy, setBusy] = useState<Format | null>(null);
  const [msg, setMsg] = useState('');

  const run = async (format: Format) => {
    const entries = listEntries(db, { from, to });
    if (!entries.length) return setMsg(t('export.empty'));
    // Hidden or deleted categories/modes still name old entries.
    const L = exportLabels(language);
    const rows = buildExportRows(entries, db.select().from(categories).all(), db.select().from(paymentModes).all(), L);
    const sum = summarize(entries);
    const name = exportFileName(from, to, format);
    setBusy(format);
    try {
      if (format === 'csv') await shareFile(name, toCsv(rows, L), 'utf8', 'text/csv');
      else if (format === 'xlsx') await shareFile(name, toXlsxBase64(rows, sum, L), 'base64', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      else await sharePdf(name, toPdfHtml(rows, sum, `${label(from)} – ${label(to)}`, L));
    } catch {
      setMsg(t('export.failed'));
    } finally {
      setBusy(null);
    }
  };

  return (
    <View style={[styles.screen, { backgroundColor: theme.colors.background }]}>
      <Stack.Screen options={{ title: t('export.title') }} />
      <ScrollView contentContainerStyle={styles.body}>
        <Text variant="labelLarge">{t('export.from')}</Text>
        <DateTimeButton mode="date" value={istDateTime(from, '12:00')} onChange={(d) => setFrom(clampYmd(d, to, 'from'))} />
        <Text variant="labelLarge">{t('export.to')}</Text>
        <DateTimeButton mode="date" value={istDateTime(to, '12:00')} onChange={(d) => setTo(clampYmd(d, from, 'to'))} />
        <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>{t('export.hint')}</Text>
        {(['csv', 'xlsx', 'pdf'] as const).map((f) => (
          <Button key={f} mode="contained-tonal" icon={ICON[f]} disabled={!!busy} onPress={() => void run(f)}>
            {t(`export.${f}`)}
          </Button>
        ))}
      </ScrollView>
      <Snackbar visible={!!msg} onDismiss={() => setMsg('')} duration={3000}>{msg}</Snackbar>
    </View>
  );
}

const ICON = { csv: 'file-delimited-outline', xlsx: 'file-excel-outline', pdf: 'file-pdf-box' } as const;

/** Picked IST day; a range never runs backwards (from > to clamps to the other end). */
function clampYmd(d: Date, other: string, side: 'from' | 'to'): string {
  const ymd = toISTDate(d);
  return side === 'from' ? (ymd > other ? other : ymd) : (ymd < other ? other : ymd);
}

const styles = StyleSheet.create({ screen: { flex: 1 }, body: { padding: 16, gap: 12 } });
