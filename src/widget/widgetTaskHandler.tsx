import type { WidgetTaskHandlerProps } from 'react-native-android-widget';
import { asAppDb, migrateDb, openDb } from '../db/client';
import type { AppDb } from '../db/types';
import { renderTodayWidget, WIDGET_NAME } from './updateWidget';

let ready: Promise<AppDb> | null = null;
/** The handler can run headless (app not open), so it opens and migrates the db itself. */
const getDb = () =>
  (ready ??= (async () => {
    const db = openDb();
    await migrateDb(db);
    return asAppDb(db);
  })());

export async function widgetTaskHandler(props: WidgetTaskHandlerProps): Promise<void> {
  if (props.widgetInfo.widgetName !== WIDGET_NAME) return;
  switch (props.widgetAction) {
    case 'WIDGET_ADDED':
    case 'WIDGET_UPDATE':
    case 'WIDGET_RESIZED':
      props.renderWidget(renderTodayWidget(await getDb()));
      break;
    default:
      break; // clicks are OPEN_APP / OPEN_URI, handled by Android
  }
}
