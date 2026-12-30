import { InterTight_400Regular } from '@expo-google-fonts/inter-tight/400Regular';
import { InterTight_700Bold } from '@expo-google-fonts/inter-tight/700Bold';
import { MuktaVaani_400Regular } from '@expo-google-fonts/mukta-vaani/400Regular';
import { MuktaVaani_700Bold } from '@expo-google-fonts/mukta-vaani/700Bold';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Asset } from 'expo-asset';
import { File } from 'expo-file-system';
import type { Language } from '../i18n';

/** The app's icon font: categories can have any of its icons. */
const ICONS = Object.values(MaterialCommunityIcons.font)[0] as number;

/** An icon's character in that font; '' for a name it doesn't have. */
export function iconChar(name: string): string {
  const code = (MaterialCommunityIcons.glyphMap as Record<string, number>)[name];
  return code ? String.fromCodePoint(code) : '';
}

async function face(family: string, weight: number, module: number): Promise<string> {
  const asset = await Asset.fromModule(module).downloadAsync();
  const data = await new File(asset.localUri!).base64();
  return `@font-face{font-family:'${family}';font-weight:${weight};src:url(data:font/ttf;base64,${data}) format('truetype')}`;
}

/** The app's fonts as embedded @font-face CSS: the print WebView can't see them otherwise. '' if loading fails. */
export async function pdfFontCss(lang: Language): Promise<string> {
  try {
    const faces = [face('Inter Tight', 400, InterTight_400Regular), face('Inter Tight', 700, InterTight_700Bold), face('MDI', 400, ICONS)];
    if (lang === 'gu') faces.push(face('Mukta Vaani', 400, MuktaVaani_400Regular), face('Mukta Vaani', 700, MuktaVaani_700Bold));
    return (await Promise.all(faces)).join('');
  } catch {
    return ''; // system sans-serif still renders everything
  }
}
