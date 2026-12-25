/** Long enough for a full push on a slow connection; React Native itself never gives up on a stalled one. */
export const FETCH_TIMEOUT_MS = 60_000;

/**
 * fetch that fails after FETCH_TIMEOUT_MS instead of waiting for ever. The timer is left running on purpose:
 * it also covers reading the body, and aborting a finished request does nothing.
 */
export const timedFetch = ((url: string, init?: RequestInit) => {
  const abort = new AbortController();
  setTimeout(() => abort.abort(), FETCH_TIMEOUT_MS);
  return fetch(url, { ...init, signal: abort.signal });
}) as typeof fetch;
