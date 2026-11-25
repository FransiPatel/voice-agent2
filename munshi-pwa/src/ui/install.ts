import { useSyncExternalStore } from 'react';

/** "Install on this phone": remembers the browser's install prompt so Settings can offer it. */
let deferred: any = null; const ls = new Set<() => void>();
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e; ls.forEach(l => l()); });
  window.addEventListener('appinstalled', () => { deferred = null; ls.forEach(l => l()); });
}
export const useCanInstall = () => useSyncExternalStore(fn => { ls.add(fn); return () => { ls.delete(fn); }; }, () => !!deferred);
export async function install() { if (!deferred) return; deferred.prompt(); try { await deferred.userChoice; } catch { /* ignore */ } deferred = null; ls.forEach(l => l()); }
