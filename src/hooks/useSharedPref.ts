import { useCallback, useSyncExternalStore } from 'react';

// Like usePersistedState, but every component reading the same key sees the
// same value (e.g. loop playback toggled in the timeline, read by the preview).
const CHANGE_EVENT = 'cc:shared-pref-change';

/** Preview loops back to frame 0 at the end instead of stopping. */
export const LOOP_PLAYBACK_KEY = 'cc.loopPlayback';

function read<T>(key: string, initial: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw != null ? (JSON.parse(raw) as T) : initial;
  } catch {
    return initial;
  }
}

export function setSharedPref<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* ignore storage errors; subscribers re-read the old value */
  }
  window.dispatchEvent(new CustomEvent(CHANGE_EVENT, { detail: key }));
}

export function toggleSharedPref(key: string): void {
  setSharedPref(key, !read(key, false));
}

export function useSharedPref<T extends string | number | boolean>(key: string, initial: T): [T, (value: T) => void] {
  const subscribe = useCallback((onChange: () => void) => {
    const handler = (event: Event) => {
      if (!(event instanceof CustomEvent) || event.detail === key) onChange();
    };
    window.addEventListener(CHANGE_EVENT, handler);
    window.addEventListener('storage', handler);
    return () => {
      window.removeEventListener(CHANGE_EVENT, handler);
      window.removeEventListener('storage', handler);
    };
  }, [key]);
  const value = useSyncExternalStore(subscribe, () => read(key, initial), () => initial);
  const set = useCallback((next: T) => setSharedPref(key, next), [key]);
  return [value, set];
}
