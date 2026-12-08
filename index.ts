import 'expo-router/entry';
import { Platform } from 'react-native';
import { registerWidgetTaskHandler } from 'react-native-android-widget';
import { widgetTaskHandler } from './src/widget/widgetTaskHandler';
import './src/notify/behavior/task'; // defines the background task before anything can run it

if (Platform.OS === 'android') registerWidgetTaskHandler(widgetTaskHandler);

// @gorhom/bottom-sheet passes dependency arrays to Reanimated hooks; harmless on native, but spams the dev log.
if (__DEV__) {
  const warn = console.warn;
  console.warn = (...args: unknown[]) => {
    if (typeof args[0] === 'string' && args[0].includes('Dependencies should only be used on the web')) return;
    warn(...args);
  };
}
