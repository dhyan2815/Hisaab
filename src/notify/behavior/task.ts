import 'react-native-get-random-values'; // must be first: a fresh identity needs crypto.getRandomValues
import * as BackgroundTask from 'expo-background-task';
import * as TaskManager from 'expo-task-manager';
import { loadIdentity } from '../../auth/identity';
import { secureStore } from '../../auth/secureStore';
import { asAppDb, migrateDb, openDb } from '../../db/client';
import { expoScheduler } from '../channel';
import { refreshCatalog } from './catalog';
import { runNudges } from './engine';

export const NUDGE_TASK = 'hisaab-nudges';

// Must be at module scope: the OS starts the JS with no screen and looks the task up by name.
TaskManager.defineTask(NUDGE_TASK, async () => {
  try {
    const db = openDb();
    await migrateDb(db);
    const api = process.env.EXPO_PUBLIC_API_URL;
    if (api) await refreshCatalog(asAppDb(db), api);
    const { userId } = await loadIdentity(secureStore);
    await runNudges(asAppDb(db), userId, new Date(), expoScheduler);
    return BackgroundTask.BackgroundTaskResult.Success;
  } catch (e) {
    console.warn('nudge task failed', e);
    return BackgroundTask.BackgroundTaskResult.Failed;
  }
});

/** Best effort (#41): the OS decides when it runs; the app works without it. Safe to call again. */
export const registerNudgeTask = () => BackgroundTask.registerTaskAsync(NUDGE_TASK, { minimumInterval: 180 });
