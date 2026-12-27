import { File, Paths } from 'expo-file-system';
import * as IntentLauncher from 'expo-intent-launcher';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { A4 } from './pdf';
import { formatISTDate, istDateTime, istMonthRange, toISTDate } from '../lib/dates';

function cacheFile(name: string): File {
  const f = new File(Paths.cache, name);
  if (f.exists) f.delete();
  return f;
}

/** A finished export in the cache directory, ready to open or share. */
export type ExportFile = { uri: string; name: string; mime: string };

const PDF = 'application/pdf';
const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

/** Writes base64 `data` to the cache directory as `name`. */
export function makeXlsx(name: string, data: string): ExportFile {
  const f = cacheFile(name);
  f.write(data, { encoding: 'base64' });
  return { uri: f.uri, name, mime: XLSX };
}

/** Renders HTML to an A4 PDF named `name`. The phone's font size must not change it: its page breaks are fixed. */
export async function makePdf(name: string, html: string): Promise<ExportFile> {
  const { uri } = await Print.printToFileAsync({ html, ...A4, textZoom: 100 });
  const f = cacheFile(name);
  new File(uri).move(f);
  return { uri: f.uri, name, mime: PDF };
}

/** Opens the system share sheet. */
export async function shareExport({ uri, name, mime }: ExportFile): Promise<void> {
  await Sharing.shareAsync(uri, { mimeType: mime, dialogTitle: name, UTI: mime === PDF ? 'com.adobe.pdf' : undefined });
}

/** Android: shows the file in the phone's own viewer. Throws when no app can open it. */
export async function openExport({ uri, mime }: ExportFile): Promise<void> {
  // flags 1 = FLAG_GRANT_READ_URI_PERMISSION, so the viewer may read our cache file.
  await IntentLauncher.startActivityAsync('android.intent.action.VIEW', { data: new File(uri).contentUri, type: mime, flags: 1 });
}

const day = (ymd: string) => formatISTDate(istDateTime(ymd, '12:00'));

/** "Hisaab Statement - Dec 2026.pdf". Whole months and years, or ones running up to `today`, are named as such; always English. */
export function exportFileName(from: string, to: string, ext: 'xlsx' | 'pdf', today = toISTDate(new Date())): string {
  const month = istMonthRange(from.slice(0, 7));
  const year = from.slice(0, 4);
  const endsToday = (len: number) => to === today && to.slice(0, len) === from.slice(0, len);
  const period =
    from === month.startDate && (to === month.endDate || endsToday(7)) ? day(from).replace(/^\d+ /, '')
    : from === `${year}-01-01` && (to === `${year}-12-31` || endsToday(4)) ? year
    : from === to ? day(from)
    : `${day(from)} to ${day(to)}`;
  return `Hisaab Statement - ${period}.${ext}`;
}
