/**
 * Rule-based parser for mixed Hindi / Gujarati / English owner speech.
 * Input: recogniser alternatives (or typed text). Output: intent, fields, confidence, language, highlights.
 */
import { dayOfMonthOnOrAfter } from '../domain/dates';
import type { Lang } from '../domain/types';
import { findDate } from './dates';
import {
  BY_W, CASH_W, CREDIT_W, CURRENCY_W, DATE_W, DAY_W, EN_CUES, GU_CUES, HI_CUES, MONTH_W, NA, NO, ORDINAL_SUFFIX, W, WEEK_W, YES,
  REL_DAYS, WEEKDAYS, NEXT_W, IN_W, JOIN_W,
} from './lexicon';
import { NUMBERS } from './lexicon';
import { isGenericPart, matchBuyer } from './names';
import { hasDevanagari, hasGujarati, tokenize, type Lexicon, type Token } from './normalize';
import { numberRuns, type NumberRun } from './numbers';
import type { AmountField, Highlight, HighlightRole, Intent, ParseContext, ParseResult, ParsedFields, RecognitionAlternative, Script } from './types';

const ALL_KEYWORDS: Lexicon[] = [
  ...Object.values(W), YES, NO, DAY_W, WEEK_W, MONTH_W, CREDIT_W, CURRENCY_W, DATE_W, BY_W, CASH_W, NEXT_W, IN_W, JOIN_W, ORDINAL_SUFFIX,
];
const STRONG_UNDO = new Set(['undo', 'vapas', 'anadu']);

export function detectLanguage(text: string, tokens: Token[], fallback: Lang): { language: Lang; script: Script; guessed: boolean } {
  const dev = (text.match(/[ऀ-ॿ]/g) || []).length;
  const guj = (text.match(/[઀-૿]/g) || []).length;
  const lat = (text.match(/[A-Za-z]/g) || []).length;
  const script: Script = dev + guj > lat ? 'native' : 'latin';
  if (guj > dev && guj >= lat * 0.3) return { language: 'gu', script, guessed: false };
  let hi = 0, gu = 0, en = 0;
  for (const t of tokens) {
    if (t.num !== undefined) continue;
    if (HI_CUES.has(t)) hi++;
    if (GU_CUES.has(t)) gu++;
    if (EN_CUES.has(t) && !hasDevanagari(t.raw) && !hasGujarati(t.raw)) en++;
  }
  // Devanagari text is Hindi unless Gujarati cue words win (hi-IN recogniser writes Gujarati speech in Devanagari)
  if (dev > guj && dev >= lat * 0.3) return { language: gu > hi ? 'gu' : 'hi', script, guessed: false };
  const max = Math.max(hi, gu, en);
  if (!max) return { language: fallback, script, guessed: true };
  const winners = ([['hi', hi], ['gu', gu], ['en', en]] as [Lang, number][]).filter(x => x[1] === max).map(x => x[0]);
  if (winners.length === 1) return { language: winners[0], script, guessed: false };
  return { language: winners.includes(fallback) ? fallback : winners[0], script, guessed: true };
}

function detectIntent(tokens: Token[], has: (l: Lexicon) => boolean, hasDate: boolean): { intent: Intent; indices: number[] } {
  const idx = (...ls: Lexicon[]) => tokens.map((t, i) => (ls.some(l => l.has(t)) ? i : -1)).filter(i => i >= 0);
  if (tokens.some(t => STRONG_UNDO.has(t.k)) || (has(W.undo) && has(W.last))) return { intent: 'undo', indices: idx(W.undo, W.last) };
  if (has(W.dispute)) return { intent: 'dispute', indices: idx(W.dispute) };
  if (has(W.export)) return { intent: 'export', indices: idx(W.export) };
  if (has(W.remind)) return { intent: 'reminder', indices: idx(W.remind) };
  const futureish = has(W.future) && (hasDate || has(BY_W) || has(W.said));
  if (has(W.promiseWord) || futureish) return { intent: 'promise', indices: idx(W.promiseWord, W.future, W.said) };
  if (has(W.sale)) return { intent: 'sale', indices: idx(W.sale) };
  if (has(W.pay) || has(W.payWeak)) return { intent: 'payment', indices: idx(W.pay, W.payWeak) };
  if (has(W.overdue) || (has(W.who) && !has(YES))) return { intent: 'overdue', indices: idx(W.overdue, W.who) };
  return { intent: 'none', indices: [] };
}

/** Distinctive (non-generic) words of buyer names and aliases, as matching keys. */
const nameCache = new WeakMap<ParseContext['buyers'], Set<string>>();
function knownNameParts(buyers: ParseContext['buyers']): Set<string> {
  let s = nameCache.get(buyers);
  if (!s) {
    s = new Set(buyers.flatMap(b => [b.name, ...b.aliases]).flatMap(n => tokenize(n)).filter(t => t.num === undefined && t.k.length >= 3 && !isGenericPart(t.k)).map(t => t.k));
    nameCache.set(buyers, s);
  }
  return s;
}

/** Amount from a single alternative, used to spot recogniser disagreement ("14,000" vs "40,000"). */
function quickAmount(text: string): number | undefined {
  const tokens = tokenize(text);
  return classifyRuns(tokens, numberRuns(tokens), undefined).amount?.value;
}

interface RunRoles {
  amount?: { value: number; run: NumberRun };
  creditDays?: number;
  bare?: number;
  roles: Map<number, HighlightRole>;
  reserved: Set<number>;
}

function classifyRuns(tokens: Token[], runs: NumberRun[], expect: ParseContext['expect']): RunRoles {
  const roles = new Map<number, HighlightRole>();
  const reserved = new Set<number>();
  const mark = (idx: number[], role: HighlightRole) => idx.forEach(i => { reserved.add(i); if (!roles.has(i)) roles.set(i, role); });
  let amount: RunRoles['amount'], creditDays: number | undefined, bare: number | undefined;
  const amounts: NumberRun[] = [], bares: NumberRun[] = [];
  for (const r of runs) {
    const prev = tokens[r.start - 1], next = tokens[r.end + 1], next2 = tokens[r.end + 2];
    if (next && DAY_W.has(next)) {
      if (!(next2 && IN_W.has(next2))) { creditDays ??= r.value; mark([...r.indices, r.end + 1], 'days'); }
      else mark([...r.indices, r.end + 1, r.end + 2], 'date');
    } else if (next && WEEK_W.has(next) && !(next2 && IN_W.has(next2))) { creditDays ??= r.value * 7; mark([...r.indices, r.end + 1], 'days'); }
    else if (next && MONTH_W.has(next) && !(next2 && IN_W.has(next2))) { creditDays ??= r.value * 30; mark([...r.indices, r.end + 1], 'days'); }
    else if (next && (DATE_W.has(next) || (ORDINAL_SUFFIX.has(next) && r.hasDigit))) mark([...r.indices, r.end + 1], 'date');
    else if (prev && CREDIT_W.has(prev) && r.value <= 365 && !r.sawMultiplier) { creditDays ??= r.value; mark(r.indices, 'days'); }
    else if (expect === 'date' && !r.sawMultiplier && r.value >= 1 && r.value <= 31) bares.push(r);
    else if (r.hasDigit || r.sawMultiplier || (next && CURRENCY_W.has(next))) {
      amounts.push(r); mark(r.indices, 'amount'); if (next && CURRENCY_W.has(next)) mark([r.end + 1], 'amount');
    } else bares.push(r);
  }
  if (amounts.length) amount = { value: amounts[0].value, run: amounts[0] };
  if (tokens.some(t => CASH_W.has(t)) && creditDays === undefined) creditDays = 0;
  if (expect === 'amount' && !amount && bares.length) { amount = { value: bares[0].value, run: bares[0] }; mark(bares[0].indices, 'amount'); bares.shift(); }
  if (expect === 'days' && creditDays === undefined) {
    const src = bares[0] ?? (amount && amount.value <= 365 ? amount.run : undefined);
    if (src) { creditDays = src.value; src.indices.forEach(i => roles.set(i, 'days')); reserved.add(src.start); if (src === amount?.run) amount = undefined; else bares.shift(); }
  }
  if (bares.length) { bare = bares[0].value; mark(bares[0].indices, 'amount'); }
  return { amount, creditDays, bare, roles, reserved };
}

export function parse(input: { text: string; alternatives?: RecognitionAlternative[]; confidence?: number }, ctx: ParseContext): ParseResult {
  const text = input.text.trim();
  const asrConfidence = input.confidence ?? input.alternatives?.[0]?.confidence ?? 1;
  const tokens = tokenize(text);
  // a word that is exactly part of a known buyer's name is not a number ("Bhavani" is not "bavan" = 52)
  const nameParts = knownNameParts(ctx.buyers);
  const runs = numberRuns(tokens.map(t => (t.num === undefined && nameParts.has(t.k) && NUMBERS.get(t, false) === undefined ? { ...t, k: `#${t.k}` } : t)));
  const has = (l: Lexicon) => tokens.some(t => l.has(t));

  const rr = classifyRuns(tokens, runs, ctx.expect);
  const { roles, reserved } = rr;
  const mark = (idx: number[], role: HighlightRole) => idx.forEach(i => { reserved.add(i); if (!roles.has(i)) roles.set(i, role); });

  // dates: future reading for promises, past reading for sales
  const future = findDate(tokens, runs, ctx.today, 'future');
  const past = findDate(tokens, runs, ctx.today, 'past');
  const { intent, indices: intentIdx } = detectIntent(tokens, has, !!future);
  mark(intentIdx, 'intent');

  const fields: ParsedFields = { buyer: { status: 'none' } };
  if (intent === 'promise' || ctx.expect === 'date') { if (future) { fields.promiseDate = future.date; mark(future.indices, 'date'); } }
  else if (intent === 'sale' && past && tokens.some((t, i) => past.indices.includes(i) && (WEEKDAYS.get(t) !== undefined || REL_DAYS.get(t) !== undefined || DATE_W.has(tokens[i + 1] ?? t)))) {
    fields.saleDate = past.date; mark(past.indices, 'date');
  }
  if (ctx.expect === 'date' && !fields.promiseDate && rr.bare !== undefined && rr.bare >= 1 && rr.bare <= 31) {
    const d = dayOfMonthOnOrAfter(ctx.today, rr.bare);
    if (d) fields.promiseDate = d;
  }

  // amounts, with similar-sounding alternatives the owner must pick between
  if (rr.amount) {
    const choices = new Set<number>([rr.amount.value]);
    if (asrConfidence < 0.9 && rr.amount.run.soundAlike) choices.add(rr.amount.run.soundAlike);
    for (const alt of input.alternatives?.slice(1, 3) ?? []) { const v = quickAmount(alt.text); if (v !== undefined && v > 0) choices.add(v); }
    const amount: AmountField = { value: rr.amount.value };
    if (choices.size > 1) amount.choices = [...choices].sort((a, b) => a - b);
    fields.amount = amount;
  }
  if (rr.creditDays !== undefined) fields.creditDays = rr.creditDays;
  if (rr.bare !== undefined) fields.bareNumber = rr.bare;

  // keywords are never part of a name
  tokens.forEach((t, i) => { if (ALL_KEYWORDS.some(l => l.has(t)) || WEEKDAYS.get(t) !== undefined || REL_DAYS.get(t, false) !== undefined) reserved.add(i); });
  const bm = matchBuyer(tokens, ctx.buyers, reserved);
  fields.buyer = bm.match;
  if (bm.match.status !== 'none') bm.indices.forEach(i => { if (!roles.has(i) || roles.get(i) === 'intent') roles.set(i, 'buyer'); });

  const ord = tokens.findIndex(t => ['pehla', 'pela', 'first', 'pahela', 'pelu'].includes(t.k));
  if (ord >= 0) fields.ordinal = 0;
  else if (tokens.some(t => ['dusra', 'dosra', 'second', 'biju', 'bijo'].includes(t.k))) fields.ordinal = 1;

  const yes = has(YES);
  const no = has(NO) || (tokens.length <= 3 && has(NA));

  const lang = detectLanguage(text, tokens, ctx.fallbackLang);

  // confidence: recogniser score × share of the sentence that was understood
  const understood = tokens.filter((_, i) => reserved.has(i) || roles.has(i)).length;
  const share = tokens.length ? understood / tokens.length : 0;
  const anything = intent !== 'none' || yes || no || fields.amount || fields.creditDays !== undefined || fields.promiseDate || fields.bareNumber !== undefined
    || bm.match.status === 'one' || bm.match.status === 'many' || fields.ordinal !== undefined || (bm.match.status === 'unknown' && ctx.expect === 'buyer');
  const confidence = anything ? Math.max(0, Math.min(1, asrConfidence * (0.55 + 0.45 * share))) : Math.min(asrConfidence, 0.2);

  const highlights: Highlight[] = [...roles.entries()].sort((a, b) => a[0] - b[0]).map(([i, role]) => ({ start: tokens[i].start, end: tokens[i].end, role }));
  return { text, intent, fields, yes, no, confidence, language: lang.language, script: lang.script, languageGuessed: lang.guessed, highlights };
}
