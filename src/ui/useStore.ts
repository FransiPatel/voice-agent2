import { createContext, useContext, useSyncExternalStore } from 'react';
import type { State, Store } from '../app/store';
import { strings, type Strings } from '../app/i18n';

export const StoreContext = createContext<Store | null>(null);

export function useStore(): Store {
  const s = useContext(StoreContext);
  if (!s) throw new Error('StoreContext missing');
  return s;
}

/** Subscribe to the whole state (it is small; components pick what they need). */
export function useAppState(): State {
  const s = useStore();
  return useSyncExternalStore(s.subscribe, s.getState);
}

export function useT(): Strings {
  return strings(useAppState().data.settings.uiLang);
}
