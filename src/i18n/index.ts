import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from './en.json';
import gu from './gu.json';

export const LANGUAGES = ['en', 'gu'] as const;
export type Language = (typeof LANGUAGES)[number];

i18n.use(initReactI18next).init({
  resources: { en: { translation: en }, gu: { translation: gu } },
  lng: 'en',
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
});

/** Preset rows are translated by key; user-created names are shown as typed. */
export const presetName = (kind: 'category' | 'paymentMode', row: { presetKey: string | null; name: string }) =>
  row.presetKey ? i18n.t(`${kind}.${row.presetKey}`, { defaultValue: row.name }) : row.name;

export default i18n;
