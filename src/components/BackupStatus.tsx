import { useTranslation } from 'react-i18next';
import { dateLabel } from '../i18n';
import { formatISTTime } from '../lib/dates';
import { askSignIn, syncNow, useSync } from '../sync/useSync';
import { Group, Row } from '../ui/Group';

const ICON = { idle: 'cloud-check-outline', syncing: 'cloud-sync-outline', offline: 'cloud-off-outline', error: 'cloud-alert-outline', signedOut: 'cloud-alert-outline' } as const;

/** The backup in words, and what a tap does: back up now, or sign in again after another phone took over. */
export function useBackup() {
  const { t } = useTranslation();
  const { status, lastSyncedAt } = useSync();
  const when = lastSyncedAt ? new Date(lastSyncedAt) : null;
  const signedOut = status === 'signedOut';
  return {
    status,
    /** The last good backup, if there was one. */
    at: when,
    icon: ICON[status],
    text: status === 'idle'
      ? (when ? t('sync.idle', { when: `${dateLabel(when)}, ${formatISTTime(when)}` }) : t('sync.never'))
      : t(`sync.${status}`),
    hint: t(signedOut ? 'sync.signInAgain' : 'settings.backupNow'),
    failed: status === 'error' || signedOut,
    done: status === 'idle' && !!when,
    onPress: () => (signedOut ? askSignIn(true) : void syncNow()),
  };
}

/** Settings → Account: the backup as a row. */
export function BackupStatus() {
  const { t } = useTranslation();
  const b = useBackup();
  return (
    <Group title={t('sync.title')}>
      <Row icon={b.icon} tone={b.failed ? 'expense' : b.done ? 'income' : 'primary'} title={b.text} subtitle={b.hint} chevron={false} onPress={b.onPress} />
    </Group>
  );
}
