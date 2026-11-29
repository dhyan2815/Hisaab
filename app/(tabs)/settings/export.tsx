import { Stack } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Snackbar, Text, TouchableRipple } from 'react-native-paper';
import { DateTimeButton } from '../../../src/components/DateTimeButton';
import { listEntries } from '../../../src/db/repo/entries';
import { listTransfers } from '../../../src/db/repo/transfers';
import { categories, paymentModes } from '../../../src/db/schema';
import { toCsv } from '../../../src/export/csv';
import { exportLabels } from '../../../src/export/labels';
import { toPdfHtml } from '../../../src/export/pdf';
import { buildExportRows, summarize } from '../../../src/export/rows';
import { exportFileName, shareFile, sharePdf } from '../../../src/export/share';
import { toXlsxBase64 } from '../../../src/export/xlsx';
import { filterTotal } from '../../../src/domain/reports';
import { formatISTDate, istDateTime, istMonthRange, prevMonth, toISTDate, toISTMonth } from '../../../src/lib/dates';
import { formatINR } from '../../../src/lib/money';
import { useDb, useLiveEntries, useLiveSettings } from '../../../src/state/DbProvider';
import { useT } from '../../../src/theme/theme';
import { RADIUS } from '../../../src/theme/tokens';
import { IconTile } from '../../../src/ui/Group';
import { Pill } from '../../../src/ui/Pill';

type Format = 'csv' | 'xlsx' | 'pdf';
type Quick = 'month' | 'last' | 'year' | 'custom';
const label = (ymd: string) => formatISTDate(istDateTime(ymd, '12:00'));

export default function ExportScreen() {
  const { t } = useTranslation();
  const { colors, font } = useT();
  const { db } = useDb();
  const { language, potsEnabled } = useLiveSettings();
  const month = istMonthRange(toISTMonth(new Date()));
  const [from, setFrom] = useState(month.startDate);
  const [to, setTo] = useState(month.endDate);
  const [busy, setBusy] = useState<Format | null>(null);
  const [msg, setMsg] = useState('');
  const [quick, setQuick] = useState<Quick>('month');
  const inRange = useLiveEntries({ from, to });
  const total = filterTotal(inRange);
  const pick = (q: Quick) => {
    setQuick(q);
    const now = toISTMonth(new Date());
    const r = q === 'month' ? month : q === 'last' ? istMonthRange(prevMonth(now)) : q === 'year' ? { startDate: `${now.slice(0, 4)}-01-01`, endDate: `${now.slice(0, 4)}-12-31` } : null;
    if (r) {
      setFrom(r.startDate);
      setTo(r.endDate);
    }
  };
  const dateBox = (lbl: string, value: string, onChange: (d: Date) => void) => (
    <DateTimeButton
      mode="date"
      value={istDateTime(value, '12:00')}
      onChange={(d) => {
        setQuick('custom');
        onChange(d);
      }}
      renderTrigger={(text, open) => (
        <TouchableRipple borderless accessibilityRole="button" accessibilityLabel={`${lbl} ${text}`} onPress={open} style={[styles.dateBox, { borderColor: colors.outline, backgroundColor: colors.background }]}>
          <View style={styles.gap6}>
            <Text style={{ color: colors.muted, fontFamily: font.semibold, fontSize: 12 }}>{lbl}</Text>
            <View style={styles.dateRow}>
              <MaterialCommunityIcons name="calendar-blank-outline" size={18} color={colors.ink} />
              <Text style={{ color: colors.ink, fontFamily: font.semibold, fontSize: 15 }}>{text}</Text>
            </View>
          </View>
        </TouchableRipple>
      )}
    />
  );

  const run = async (format: Format) => {
    const entries = listEntries(db, { from, to });
    const transfers = potsEnabled ? listTransfers(db, { from, to }) : [];
    if (!entries.length && !transfers.length) return setMsg(t('export.empty'));
    // Hidden or deleted categories/modes still name old entries.
    const L = exportLabels(language);
    const rows = buildExportRows(entries, db.select().from(categories).all(), db.select().from(paymentModes).all(), L, { pots: !!potsEnabled, transfers });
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
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <Stack.Screen options={{ title: t('export.title') }} />
      <ScrollView contentContainerStyle={styles.body}>
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.hairline }]}>
          <View style={styles.chips}>
            {(['month', 'last', 'year', 'custom'] as const).map((q) => (
              <Pill key={q} label={t(`export.quick.${q}`)} selected={quick === q} onPress={() => pick(q)} />
            ))}
          </View>
          <View style={styles.row}>
            {dateBox(t('export.from'), from, (d) => setFrom(clampYmd(d, to, 'from')))}
            {dateBox(t('export.to'), to, (d) => setTo(clampYmd(d, from, 'to')))}
          </View>
        </View>
        <View style={[styles.preview, { backgroundColor: colors.primaryContainer }]}>
          <Text style={{ flex: 1, color: colors.onPrimaryContainer, fontFamily: font.bold, fontSize: 15 }}>{t('search.count', { count: inRange.length })}</Text>
          <Text style={{ color: colors.onPrimaryContainer, fontFamily: font.num.semibold, fontSize: 14 }}>{`−${formatINR(total.outRupees)} · +${formatINR(total.inRupees)}`}</Text>
        </View>
        {(['csv', 'xlsx', 'pdf'] as const).map((f) => (
          <TouchableRipple
            key={f}
            accessibilityRole="button"
            disabled={!!busy}
            onPress={() => void run(f)}
            style={[styles.option, { backgroundColor: colors.surface, borderColor: colors.hairline }, busy && busy !== f && styles.dim]}
          >
            <View style={styles.optionRow}>
              <IconTile icon={ICON[f]} />
              <View style={styles.flex}>
                <Text style={{ color: colors.ink, fontFamily: font.bold, fontSize: 16 }}>{t(`export.${f}`)}</Text>
                <Text style={{ color: colors.muted, fontFamily: font.regular, fontSize: 13, marginTop: 3 }}>{t(`export.${f}Hint`)}</Text>
              </View>
              <MaterialCommunityIcons name="share-variant-outline" size={20} color={colors.muted} />
            </View>
          </TouchableRipple>
        ))}
        <Text style={[styles.hint, { color: colors.muted, fontFamily: font.regular }]}>{t('export.hint')}</Text>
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

const styles = StyleSheet.create({
  screen: { flex: 1 },
  body: { padding: 16, paddingTop: 4, gap: 12 },
  card: { padding: 16, gap: 12, borderRadius: RADIUS.card, borderWidth: 1 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  row: { flexDirection: 'row', gap: 10 },
  dateBox: { flex: 1, paddingVertical: 12, paddingHorizontal: 14, borderRadius: RADIUS.button, borderWidth: 1.5 },
  gap6: { gap: 6 },
  dateRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  preview: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 14, paddingHorizontal: 16, borderRadius: RADIUS.card },
  option: { paddingVertical: 14, paddingHorizontal: 16, borderRadius: RADIUS.card, borderWidth: 1 },
  optionRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  flex: { flex: 1 },
  dim: { opacity: 0.5 },
  hint: { fontSize: 13, lineHeight: 19, marginHorizontal: 4 },
});
