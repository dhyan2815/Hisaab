import { File, Paths } from 'expo-file-system';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { formatISTDate, istDateTime, istMonthRange } from '../lib/dates';

function cacheFile(name: string): File {
  const f = new File(Paths.cache, name);
  if (f.exists) f.delete();
  return f;
}

/** Writes `data` to the cache directory as `name`, then opens the system share sheet. */
export async function shareFile(name: string, data: string, encoding: 'utf8' | 'base64', mime: string): Promise<void> {
  const f = cacheFile(name);
  f.write(data, { encoding });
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

/** "Hisaab Statement - Dec 2026.pdf". Whole months and years are named as such; always English. */
export function exportFileName(from: string, to: string, ext: 'csv' | 'xlsx' | 'pdf'): string {
  const month = istMonthRange(from.slice(0, 7));
  const year = from.slice(0, 4);
  const period =
    from === month.startDate && to === month.endDate ? day(from).replace(/^\d+ /, '')
    : from === `${year}-01-01` && to === `${year}-12-31` ? year
    : from === to ? day(from)
    : `${day(from)} to ${day(to)}`;
  return `Hisaab Statement - ${period}.${ext}`;
}
