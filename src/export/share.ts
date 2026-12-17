import { File, Paths } from 'expo-file-system';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { formatISTDate, istDateTime, istMonthRange, toISTDate } from '../lib/dates';

function cacheFile(name: string): File {
  const f = new File(Paths.cache, name);
  if (f.exists) f.delete();
  return f;
}

/** Writes base64 `data` to the cache directory as `name`, then opens the system share sheet. */
export async function shareFile(name: string, data: string, mime: string): Promise<void> {
  const f = cacheFile(name);
  f.write(data, { encoding: 'base64' });
  await Sharing.shareAsync(f.uri, { mimeType: mime, dialogTitle: name });
}

/** Renders HTML to a PDF named `name` and shares it. */
export async function sharePdf(name: string, html: string): Promise<void> {
  const { uri } = await Print.printToFileAsync({ html });
  const f = cacheFile(name);
  new File(uri).move(f);
  await Sharing.shareAsync(f.uri, { mimeType: 'application/pdf', dialogTitle: name, UTI: 'com.adobe.pdf' });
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
