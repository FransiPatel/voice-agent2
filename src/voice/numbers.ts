import { CONFUSABLE, EN_NUMBER_WORDS, EN_TENS, EN_UNITS, FRACTIONS, GU, HI_DEVA, HI_LATN, JOIN_W, MODIFIERS, MULTIPLIERS, NUMBERS } from './lexicon';
import { romanize, type Token } from './normalize';

type Item = { i: number; kind: 'num' | 'mod' | 'mul'; val: number; digit: boolean; en: boolean };

export interface NumberRun {
  /** token index range, inclusive */
  start: number;
  end: number;
  value: number;
  /** written with digits ("40,000") */
  hasDigit: boolean;
  /** contains hazaar / lakh / sau … */
  sawMultiplier: boolean;
  /** token indices that belong to the run */
  indices: number[];
  /** a similar-sounding reading ("fourteen thousand" ↔ "forty thousand") */
  soundAlike?: number;
}

function classify(t: Token, next?: Token): Item | null {
  if (t.num !== undefined) return { i: -1, kind: 'num', val: t.num, digit: true, en: false };
  const m = MULTIPLIERS.get(t);
  if (m !== undefined) return { i: -1, kind: 'mul', val: m, digit: false, en: false };
  const f = FRACTIONS.get(t);
  if (f !== undefined) return { i: -1, kind: 'num', val: f, digit: false, en: false };
  const mod = MODIFIERS.get(t, false);
  if (mod !== undefined && next && (NUMBERS.get(next, false) !== undefined || next.num !== undefined)) return { i: -1, kind: 'mod', val: mod, digit: false, en: false };
  const n = NUMBERS.get(t);
  if (n !== undefined) return { i: -1, kind: 'num', val: n, digit: false, en: EN_NUMBER_WORDS.has(t) };
  return null;
}

function evaluate(items: Item[], swapIndex = -1): { value: number; sawMul: boolean } {
  let total = 0, cur = 0, mod = 0, sawMul = false;
  items.forEach((it, idx) => {
    if (it.kind === 'mod') { mod = it.val; return; }
    if (it.kind === 'num') {
      const v = idx === swapIndex ? CONFUSABLE[it.val] : it.val;
      cur += v + mod; mod = 0; return;
    }
    sawMul = true;
    if (it.val === 100) cur = (cur || 1) * 100;
    else { total += (cur || 1) * it.val; cur = 0; }
  });
  return { value: Math.round((total + cur) * 100) / 100, sawMul };
}

/** Group consecutive number words / digits / multipliers into values. "do lakh aur pachas hazaar" = 2,50,000. */
export function numberRuns(tokens: Token[]): NumberRun[] {
  const runs: NumberRun[] = [];
  let cur: Item[] = [];
  const flush = () => {
    if (!cur.length) return;
    const nums = cur.filter(x => x.kind !== 'mod');
    if (nums.length) {
      const { value, sawMul } = evaluate(cur);
      const run: NumberRun = {
        start: cur[0].i, end: cur[cur.length - 1].i, value, hasDigit: cur.some(x => x.digit), sawMultiplier: sawMul,
        indices: cur.map(x => x.i),
      };
      const swap = cur.findIndex(x => x.kind === 'num' && x.en && CONFUSABLE[x.val] !== undefined);
      if (swap >= 0) run.soundAlike = evaluate(cur, swap).value;
      runs.push(run);
    }
    cur = [];
  };
  tokens.forEach((t, i) => {
    const it = classify(t, tokens[i + 1]);
    if (it) {
      it.i = i;
      const last = cur[cur.length - 1];
      // two plain numbers in a row are separate values ("40,000 30 din"), except English "forty five"
      if (last && it.kind === 'num' && last.kind === 'num' && (it.digit || last.digit || !(last.en && last.val >= 20 && last.val % 10 === 0 && it.val < 10))) flush();
      cur.push(it);
    } else if (cur.length && JOIN_W.has(t) && tokens[i + 1] && classify(tokens[i + 1], tokens[i + 2])) {
      /* "aur" / "and" joins parts of one amount */
    } else flush();
  });
  flush();
  return runs;
}

/* ---------------- number → words (for speech) ---------------- */

export type SpeechLocale = 'en' | 'hi' | 'hi-Latn' | 'gu' | 'gu-Latn';

const UNITS: Record<SpeechLocale, { c: string; l: string; t: string; h: string }> = {
  en: { c: 'crore', l: 'lakh', t: 'thousand', h: 'hundred' },
  hi: { c: 'करोड़', l: 'लाख', t: 'हज़ार', h: 'सौ' },
  'hi-Latn': { c: 'crore', l: 'lakh', t: 'hazaar', h: 'sau' },
  gu: { c: 'કરોડ', l: 'લાખ', t: 'હજાર', h: 'સો' },
  'gu-Latn': { c: 'karod', l: 'lakh', t: 'hajar', h: 'so' },
};

function words99(n: number, loc: SpeechLocale): string {
  switch (loc) {
    case 'en': { if (n < 20) return EN_UNITS[n]; const t = EN_TENS[Math.floor(n / 10)], u = n % 10; return u ? `${t} ${EN_UNITS[u]}` : t; }
    case 'hi': return HI_DEVA[n - 1];
    case 'hi-Latn': return HI_LATN[n - 1];
    case 'gu': return GU[n - 1];
    case 'gu-Latn': return romanize(GU[n - 1]);
  }
}

/** 485000 → "chaar lakh pachasi hazaar" (hi-Latn). Indian grouping: crore, lakh, thousand, hundred. */
export function numberToWords(value: number, loc: SpeechLocale): string {
  let n = Math.round(value);
  if (n === 0) return { en: 'zero', hi: 'शून्य', 'hi-Latn': 'zero', gu: 'શૂન્ય', 'gu-Latn': 'shunya' }[loc];
  const U = UNITS[loc], parts: string[] = [];
  const cr = Math.floor(n / 1e7); n %= 1e7;
  const la = Math.floor(n / 1e5); n %= 1e5;
  const th = Math.floor(n / 1e3); n %= 1e3;
  const hu = Math.floor(n / 100); const rest = n % 100;
  if (cr) parts.push(`${cr < 100 ? words99(cr, loc) : String(cr)} ${U.c}`);
  if (la) parts.push(`${words99(la, loc)} ${U.l}`);
  if (th) parts.push(`${words99(th, loc)} ${U.t}`);
  if (hu) parts.push(`${words99(hu, loc)} ${U.h}`);
  if (rest) parts.push(words99(rest, loc));
  return parts.join(' ');
}
