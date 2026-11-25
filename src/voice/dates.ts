import { addDays, dayOfMonthOnOrAfter, dayOfMonthOnOrBefore, nextWeekday, previousWeekday, upcomingWeekday, weekday } from '../domain/dates';
import type { ISODate } from '../domain/types';
import { DATE_W, DAY_W, IN_W, MONTH_W, NEXT_W, ORDINAL_SUFFIX, REL_DAYS, WEEK_W, WEEKDAYS } from './lexicon';
import type { Token } from './normalize';
import type { NumberRun } from './numbers';

export interface DateHit {
  date: ISODate;
  /** token indices that expressed the date */
  indices: number[];
}

/**
 * Find a date in the sentence. `mode` decides how "kal" and bare weekdays are read:
 * future for promises ("Friday tak", "kal dega"), past for sales ("kal maal diya").
 * Handles: weekdays (Friday / shukravar / શુક્રવાર), kal / parso / aaj, "agle hafte", "15 tareekh", "10 din mein".
 */
export function findDate(tokens: Token[], runs: NumberRun[], today: ISODate, mode: 'future' | 'past'): DateHit | null {
  const hasNext = (i: number) => i > 0 && NEXT_W.has(tokens[i - 1]);

  // weekday, optionally "agle Friday"
  for (let i = 0; i < tokens.length; i++) {
    const wd = WEEKDAYS.get(tokens[i]);
    if (wd === undefined) continue;
    const idx = [i];
    if (mode === 'past') return { date: previousWeekday(today, wd), indices: idx };
    let d = nextWeekday(today, wd);
    const nextIdx = tokens.findIndex((t, k) => k < i && NEXT_W.has(t) && (k === i - 1 || WEEK_W.has(tokens[k + 1])));
    if (hasNext(i) || nextIdx >= 0) {
      // "agle Friday" / "agle hafte Friday": the one in next week, not this week
      const nextMonday = upcomingWeekday(addDays(today, 1), 1);
      if (d < nextMonday) d = addDays(d, 7);
      idx.unshift(...(nextIdx >= 0 ? [nextIdx, nextIdx + 1].filter(k => k !== i) : [i - 1]));
    }
    return { date: d, indices: idx };
  }

  // "15 tareekh" / "15th"
  for (const r of runs) {
    const nx = tokens[r.end + 1];
    if (nx && (DATE_W.has(nx) || (ORDINAL_SUFFIX.has(nx) && r.hasDigit)) && r.value >= 1 && r.value <= 31 && Number.isInteger(r.value)) {
      const d = mode === 'future' ? dayOfMonthOnOrAfter(today, r.value) : dayOfMonthOnOrBefore(today, r.value);
      if (d) return { date: d, indices: [...r.indices, r.end + 1] };
    }
  }

  // "10 din mein" / "2 hafte baad" (future only)
  if (mode === 'future') {
    for (const r of runs) {
      const unit = tokens[r.end + 1], after = tokens[r.end + 2];
      if (!unit || !after || !IN_W.has(after)) continue;
      const mult = DAY_W.has(unit) ? 1 : WEEK_W.has(unit) ? 7 : MONTH_W.has(unit) ? 30 : 0;
      if (mult) return { date: addDays(today, r.value * mult), indices: [...r.indices, r.end + 1, r.end + 2] };
    }
  }

  // "agle hafte" → Monday of next week; "agle mahine" → 1st of next month
  for (let i = 1; i < tokens.length; i++) {
    if (!NEXT_W.has(tokens[i - 1])) continue;
    if (WEEK_W.has(tokens[i])) return { date: upcomingWeekday(addDays(today, 1), 1), indices: [i - 1, i] };
    if (MONTH_W.has(tokens[i])) {
      const d = dayOfMonthOnOrAfter(addDays(today, 1), 1);
      if (d) return { date: d, indices: [i - 1, i] };
    }
  }

  // aaj / kal / parso
  for (let i = 0; i < tokens.length; i++) {
    const rel = REL_DAYS.get(tokens[i], false);
    if (!rel) continue;
    const sign = mode === 'future' ? 1 : -1;
    const d = rel === 'today' ? today : rel === 'kal' ? addDays(today, sign) : rel === 'parso' ? addDays(today, 2 * sign)
      : rel === 'tomorrow' ? addDays(today, 1) : addDays(today, -1);
    return { date: d, indices: [i] };
  }
  return null;
}

/** True if a weekday word is present (used to tell a promise from a plain statement). */
export const mentionsWeekday = (tokens: Token[]) => tokens.some(t => WEEKDAYS.get(t) !== undefined);
export { weekday };
