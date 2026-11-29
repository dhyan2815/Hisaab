import { Appearance, Platform } from 'react-native';
import { requestWidgetUpdate } from 'react-native-android-widget';
import type { AppDb } from '../db/types';
import { settings } from '../db/schema';
import i18n from '../i18n';
import { formatINR } from '../lib/money';
import { TodayWidget } from './TodayWidget';
import { widgetData, widgetLabels } from './widgetData';

export const WIDGET_NAME = 'Today';

/** The widget tree for the current data; also used by the headless task handler. */
export function renderTodayWidget(db: AppDb, now = new Date()) {
  const { todayOutRupees, monthOutRupees, monthByPot, balances } = widgetData(db, now);
  const split = balances ?? monthByPot;
  const row = db.select({ l: settings.language, theme: settings.theme }).from(settings).get();
  const lng = row?.l ?? 'en';
  const pref = row?.theme ?? 'system';
  const dark = pref === 'system' ? Appearance.getColorScheme() === 'dark' : pref === 'dark';
  const t = i18n.getFixedT(lng);
  const { day, month } = widgetLabels(now, lng);
  return (
    <TodayWidget
      todayOut={todayOutRupees}
      monthOut={monthOutRupees}
      todayLabel={day}
      monthLabel={month}
      addLabel={t('widget.add')}
      dark={dark}
      split={split && t('widget.potSplit', { cash: signed(split.cash), online: signed(split.online) })}
    />
  );
}

/** Re-renders every placed "Today" widget. Android only. */
export async function updateWidget(db: AppDb): Promise<void> {
  if (Platform.OS !== 'android') return;
  await requestWidgetUpdate({ widgetName: WIDGET_NAME, renderWidget: () => renderTodayWidget(db) });
}

const signed = (p: number) => (p < 0 ? '−' : '') + formatINR(Math.abs(p));
