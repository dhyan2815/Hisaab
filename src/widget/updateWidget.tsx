import { Platform } from 'react-native';
import { requestWidgetUpdate } from 'react-native-android-widget';
import type { AppDb } from '../db/types';
import { settings } from '../db/schema';
import i18n from '../i18n';
import { toISTMonth } from '../lib/dates';
import { TodayWidget } from './TodayWidget';
import { widgetData } from './widgetData';

export const WIDGET_NAME = 'Today';

/** The widget tree for the current data; also used by the headless task handler. */
export function renderTodayWidget(db: AppDb, now = new Date()) {
  const { todayOutPaise, monthOutPaise } = widgetData(db, now);
  const lng = db.select({ l: settings.language }).from(settings).get()?.l ?? 'en';
  const t = i18n.getFixedT(lng);
  return (
    <TodayWidget
      todayOut={todayOutPaise}
      monthOut={monthOutPaise}
      todayLabel={t('widget.today')}
      monthLabel={t(`months.${Number(toISTMonth(now).slice(5))}`)}
      addLabel={t('widget.add')}
    />
  );
}

/** Re-renders every placed "Today" widget. Android only. */
export async function updateWidget(db: AppDb): Promise<void> {
  if (Platform.OS !== 'android') return;
  await requestWidgetUpdate({ widgetName: WIDGET_NAME, renderWidget: () => renderTodayWidget(db) });
}
