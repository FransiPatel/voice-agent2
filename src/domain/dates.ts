import type { ISODate } from './types';

const MS_DAY = 86_400_000;
const pad = (n: number) => String(n).padStart(2, '0');

export function toISO(d: Date): ISODate {
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

export function fromISO(s: ISODate): Date {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function isISODate(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  return toISO(fromISO(s)) === s;
}

export function addDays(s: ISODate, n: number): ISODate {
  return toISO(new Date(fromISO(s).getTime() + n * MS_DAY));
}

/** a − b in whole days. */
export function diffDays(a: ISODate, b: ISODate): number {
  return Math.round((fromISO(a).getTime() - fromISO(b).getTime()) / MS_DAY);
}

/** 0 = Sunday … 6 = Saturday */
export function weekday(s: ISODate): number {
  return fromISO(s).getUTCDay();
}

/** Next date (strictly after `from`) that falls on `wd`. */
export function nextWeekday(from: ISODate, wd: number): ISODate {
  const delta = (wd - weekday(from) + 7) % 7 || 7;
  return addDays(from, delta);
}

/** Same or next date that falls on `wd` (today counts). */
export function upcomingWeekday(from: ISODate, wd: number): ISODate {
  return addDays(from, (wd - weekday(from) + 7) % 7);
}

/** Most recent date on or before `from` that falls on `wd`. */
export function previousWeekday(from: ISODate, wd: number): ISODate {
  return addDays(from, -((weekday(from) - wd + 7) % 7));
}

/** Date for day-of-month `dom`: this month if not yet past, else next month. */
export function dayOfMonthOnOrAfter(from: ISODate, dom: number): ISODate | null {
  const d = fromISO(from);
  for (let k = 0; k < 3; k++) {
    const y = d.getUTCFullYear(), m = d.getUTCMonth() + k;
    const cand = new Date(Date.UTC(y, m, dom));
    if (cand.getUTCDate() !== dom) continue; // e.g. 31st in a short month
    const iso = toISO(cand);
    if (iso >= from) return iso;
  }
  return null;
}

export function dayOfMonthOnOrBefore(from: ISODate, dom: number): ISODate | null {
  const d = fromISO(from);
  for (let k = 0; k < 3; k++) {
    const cand = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - k, dom));
    if (cand.getUTCDate() !== dom) continue;
    const iso = toISO(cand);
    if (iso <= from) return iso;
  }
  return null;
}

const MON3 = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

/**
 * Loose date parser for book exports: 17-Oct-2026, 17 Oct 2026, 17/10/2026, 17-10-26, 2026-10-17.
 * Day-first (Indian) for numeric dates.
 */
export function parseLooseDate(raw: string): ISODate | null {
  const s = raw.trim().toLowerCase();
  if (!s) return null;
  let m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/);
  if (m) return mk(+m[1], +m[2], +m[3]);
  m = s.match(/^(\d{1,2})[-/. ]([a-z]{3,9})[-/. ,]+(\d{2,4})$/);
  if (m) {
    const mi = MON3.indexOf(m[2].slice(0, 3));
    if (mi < 0) return null;
    return mk(year(+m[3]), mi + 1, +m[1]);
  }
  m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})$/);
  if (m) return mk(year(+m[3]), +m[2], +m[1]);
  return null;
  function year(y: number) { return y < 100 ? 2000 + y : y; }
  function mk(y: number, mo: number, d: number): ISODate | null {
    const iso = `${y}-${pad(mo)}-${pad(d)}`;
    return isISODate(iso) ? iso : null;
  }
}
