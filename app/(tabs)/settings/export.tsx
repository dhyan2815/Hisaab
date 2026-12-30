import type { BottomSheetModal } from '@gorhom/bottom-sheet';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Snackbar, Text, TouchableRipple } from 'react-native-paper';
import { ExportSheet } from '../../../src/components/ExportSheet';
import { ExportReadyDialog } from '../../../src/components/ExportReadyDialog';
import { DateTimeButton } from '../../../src/components/DateTimeButton';
import { listEntries } from '../../../src/db/repo/entries';
import { categories, paymentModes } from '../../../src/db/schema';
import { filterByCategories, filterNote } from '../../../src/export/filter';
import { iconChar, pdfFontCss } from '../../../src/export/fonts';
import { exportLabels } from '../../../src/export/labels';
import { toPdfHtml } from '../../../src/export/pdf';
import { buildExportRows, summarize } from '../../../src/export/rows';
import { exportFileName, makePdf, makeXlsx, type ExportFile } from '../../../src/export/share';
import { filterTotal } from '../../../src/domain/reports';
import { dateLabel, periodLabel } from '../../../src/i18n';
import { istDateTime, istMonthRange, prevMonth, toISTDate, toISTMonth } from '../../../src/lib/dates';
import { formatINR } from '../../../src/lib/money';
import { useDb, useLiveEntries, useLiveSettings } from '../../../src/state/DbProvider';
import { useT } from '../../../src/theme/theme';
import { RADIUS } from '../../../src/theme/tokens';
import { useBarScroll, useTabBarSpace } from '../../../src/ui/barScroll';
import { FitText } from '../../../src/ui/FitText';
import { IconTile } from '../../../src/ui/Group';
import { Pill } from '../../../src/ui/Pill';

type Format = 'xlsx' | 'pdf';
type Quick = 'month' | 'last' | 'year' | 'custom';
const label = (ymd: string) => dateLabel(istDateTime(ymd, '12:00'));

export default function ExportScreen() {
  const { t } = useTranslation();
  const { colors, font } = useT();
  const barScroll = useBarScroll();
  const space = useTabBarSpace();
  const { db } = useDb();
  const { language, potsEnabled } = useLiveSettings();
  // Running periods end today, not on their last calendar day.
  const today = toISTDate(new Date());
  const month = { startDate: istMonthRange(today.slice(0, 7)).startDate, endDate: today };
  const [from, setFrom] = useState(month.startDate);
  const [to, setTo] = useState(month.endDate);
  const [busy, setBusy] = useState<Format | null>(null);
  const [msg, setMsg] = useState('');
  const [ready, setReady] = useState<ExportFile | null>(null);
  const [quick, setQuick] = useState<Quick>('month');
  const inRange = useLiveEntries({ from, to });
  const total = filterTotal(inRange);
  const sheet = useRef<BottomSheetModal>(null);
  const [format, setFormat] = useState<Format>('pdf');
  // Hidden or deleted categories still name old entries.
  const allCategories = db.select().from(categories).all();
  const pick = (q: Quick) => {
    setQuick(q);
    const now = toISTMonth(new Date());
    const r = q === 'month' ? month : q === 'last' ? istMonthRange(prevMonth(now)) : q === 'year' ? { startDate: `${now.slice(0, 4)}-01-01`, endDate: today } : null;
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
              <Text style={{ flexShrink: 1, color: colors.ink, fontFamily: font.semibold, fontSize: 15 }}>{text}</Text>
            </View>
          </View>
        </TouchableRipple>
      )}
    />
  );

  const choose = (f: Format) => {
    if (!inRange.length) return setMsg(t('export.empty'));
    setFormat(f);
    sheet.current?.present();
  };

  const run = async (selected: ReadonlySet<string>) => {
    const all = listEntries(db, { from, to });
    const entries = filterByCategories(all, selected);
    if (!entries.length) return setMsg(t('export.empty'));
    const L = exportLabels(language);
    const note = filterNote(all, selected, allCategories, L);
    // Hidden or deleted modes still name old entries.
    const rows = buildExportRows(entries, allCategories, db.select().from(paymentModes).all(), L, { pots: !!potsEnabled });
    const sum = summarize(entries);
    const name = exportFileName(from, to, format);
    const range = `${label(from)} – ${label(to)}`;
    setBusy(format);
    try {
      const pdf = async () => {
        const fontCss = await pdfFontCss(language);
        return makePdf(name, toPdfHtml(rows, sum, { range, period: periodLabel(from, to), labels: L, fontCss, note, icon: fontCss ? iconChar : undefined }));
      };
      // require, not import: the spreadsheet library is big, so it loads when a file is made, not when this page opens.
      const { toXlsxBase64 } = require('../../../src/export/xlsx') as typeof import('../../../src/export/xlsx');
      setReady(format === 'xlsx'
        ? makeXlsx(name, toXlsxBase64(rows, sum, range, L, note))
        : await pdf());
    } catch {
      setMsg(t('export.failed'));
    } finally {
      setBusy(null);
    }
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScrollView {...barScroll} contentContainerStyle={[styles.body, { paddingBottom: space }]}>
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
          <FitText style={{ flexShrink: 1, color: colors.onPrimaryContainer, fontFamily: font.num.semibold, fontSize: 14 }}>{`−${formatINR(total.outRupees)} · +${formatINR(total.inRupees)}`}</FitText>
        </View>
        {(['xlsx', 'pdf'] as const).map((f) => (
          <TouchableRipple
            key={f}
            accessibilityRole="button"
            disabled={!!busy}
            onPress={() => choose(f)}
            style={[styles.option, { backgroundColor: colors.surface, borderColor: colors.hairline }, busy && busy !== f && styles.dim]}
          >
            <View style={styles.optionRow}>
              <IconTile icon={ICON[f]} />
              <View style={styles.flex}>
                <Text style={{ color: colors.ink, fontFamily: font.bold, fontSize: 16 }}>{t(`export.${f}`)}</Text>
                <Text style={{ color: colors.muted, fontFamily: font.regular, fontSize: 13, marginTop: 3 }}>{t(`export.${f}Hint`)}</Text>
              </View>
              <MaterialCommunityIcons name="file-download-outline" size={20} color={colors.muted} />
            </View>
          </TouchableRipple>
        ))}
        <Text style={[styles.hint, { color: colors.muted, fontFamily: font.regular }]}>{t('export.hint')}</Text>
      </ScrollView>
      <ExportSheet ref={sheet} entries={inRange} categories={allCategories} actionLabel={t(`export.${format}`)} onExport={(s) => void run(s)} />
      <ExportReadyDialog file={ready} onDismiss={() => setReady(null)} />
      <Snackbar wrapperStyle={{ bottom: space, paddingBottom: 0 }} visible={!!msg} onDismiss={() => setMsg('')} duration={3000}>{msg}</Snackbar>
    </View>
  );
}

const ICON = { xlsx: 'file-excel-outline', pdf: 'file-pdf-box' } as const;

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
