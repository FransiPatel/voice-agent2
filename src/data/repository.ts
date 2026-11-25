import type { AppData } from '../domain/types';

/**
 * Persistence boundary. The app only talks to this interface, so the localStorage
 * implementation can be swapped for an HTTP API without touching domain or UI code.
 */
export interface Repository {
  load(): Promise<AppData | null>;
  save(data: AppData): Promise<void>;
  clear(): Promise<void>;
}

/** Minimal Storage shape so tests can pass an in-memory map. */
export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export class LocalStorageRepository implements Repository {
  constructor(private readonly store: KeyValueStore | null = safeLocalStorage(), private readonly key = 'munshi:data:v1') {}

  async load(): Promise<AppData | null> {
    if (!this.store) return null;
    try {
      const raw = this.store.getItem(this.key);
      if (!raw) return null;
      const data = JSON.parse(raw) as AppData;
      return data && data.version === 1 && Array.isArray(data.buyers) ? data : null;
    } catch {
      return null;
    }
  }

  async save(data: AppData): Promise<void> {
    try { this.store?.setItem(this.key, JSON.stringify(data)); } catch { /* quota / private mode: keep working in memory */ }
  }

  async clear(): Promise<void> {
    try { this.store?.removeItem(this.key); } catch { /* ignore */ }
  }
}

/** In-memory repository for tests and for browsers that block storage. */
export class MemoryRepository implements Repository {
  private data: AppData | null = null;
  async load() { return this.data ? structuredClone(this.data) : null; }
  async save(d: AppData) { this.data = structuredClone(d); }
  async clear() { this.data = null; }
}

function safeLocalStorage(): KeyValueStore | null {
  try { return typeof localStorage !== 'undefined' ? localStorage : null; } catch { return null; }
}
