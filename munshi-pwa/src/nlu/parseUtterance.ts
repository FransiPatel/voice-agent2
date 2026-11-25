/**
 * Language understanding for Munshi, in one replaceable module.
 *
 * `parseUtterance` turns a spoken or typed sentence (Gujarati, Hindi, English, or a mix) into
 * intent + entities (buyer, amount, credit days, date) with their position in the sentence.
 * It is rule-based and runs on the phone. To use Bhashini or Sarvam later, implement the same
 * `Understand` signature and swap it in `engine.ts`.
 */
import type { Buyer, ISODate, Lang } from '../domain/types';
import { addDays, fromISO, toISO } from '../lib/dates';
import { DAYW, CREDW, EN_MARK, FRAC, GU_MARK, HI_MARK, K, KW, MULT, NEXTW, NUMW, RELD, TARIKH, WDMAP, WEEKW, inSet, isIndic, lookup, nk, skeleton, variants } from './lexicon';

export type Intent = 'sale' | 'payment' | 'promise' | 'remind' | 'evidence' | 'pending' | 'undo';
export type TagRole = 'buyer' | 'amount' | 'days' | 'date';
export interface Tag { role: TagRole; text: string }
export interface Parsed {
  text: string;
  lang: Lang | null;
  /** false when the language could not be told (e.g. only digits) */
  langSure: boolean;
  intent: Intent | null;
  buyer: { id: string | null; cands: string[] };
  amount: number | null;
  days: number | null;
  date: ISODate | null;
  yes: boolean;
  no: boolean;
  conf: number;
  /** anything we could use at all */
  meaningful: boolean;
  tags: Tag[];
  /** fields the intent needs that were not said */
  missing: Array<'buyer' | 'amount' | 'days' | 'date'>;
  tokens: number;
}
export interface UnderstandInput { text: string; confidence?: number }
export interface UnderstandContext { buyers: Buyer[]; today: ISODate; lang: Lang }
export type Understand = (input: UnderstandInput, ctx: UnderstandContext) => Parsed;

interface Tok { raw: string; key: string; start: number; end: number; num: number | null }

const normDigits = (t: string) => t.replace(/[०-९]/g, c => String(c.charCodeAt(0) - 0x966)).replace(/[૦-૯]/g, c => String(c.charCodeAt(0) - 0xae6));

function tokenize(text: string): Tok[] {
  const out: Tok[] = []; const re = /\d[\d,]*(?:\.\d+)?|[\p{L}\p{M}]+/gu; let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    let raw = m[0]; const isNum = /^\d/.test(raw);
    if (isNum) raw = raw.replace(/,+$/, '');
    out.push({ raw, key: isNum ? raw : nk(raw.toLowerCase()), start: m.index, end: m.index + raw.length, num: isNum ? parseFloat(raw.replace(/,/g, '')) : null });
  }
  return out;
}

function lev(a: string, b: string): number {
  const m = a.length, n = b.length; if (Math.abs(m - n) > 1) return 2;
  const d: number[][] = Array.from({ length: m + 1 }, (_, i) => [i]); for (let j = 1; j <= n; j++) d[0][j] = j;
  for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[m][n];
}

const GENERIC = new Set(['traders', 'steel', 'auto', 'parts', 'plastics', 'packaging', 'hardware', 'industries', 'enterprise', 'enterprises', 'agency', 'stores', 'store', 'textiles', 'works', 'co', 'company']);

function wordMatches(tok: Tok, w: string): boolean {
  if (isIndic(tok.key)) {
    const sw = skeleton(w); if (sw.length < 2) return false;
    return variants(tok.key).some(v => { const st = skeleton(v); return st.length >= 2 && (st === sw || (sw.length >= 4 && lev(st, sw) <= 1)); });
  }
  if (!/^[a-z]+$/.test(tok.key)) return false;
  const k = nk(w.toLowerCase());
  return tok.key === k || tok.key === k + 'ji' || (k.length >= 5 && tok.key.length >= 4 && lev(tok.key, k) <= 1) || (k.length >= 4 && tok.key.startsWith(k) && tok.key.length <= k.length + 3);
}

function matchBuyers(text: string, toks: Tok[], buyers: Buyer[]): { id: string | null; cands: string[]; span: [number, number] | null } {
  const scores: { id: string; score: number; start: number; end: number }[] = [];
  for (const b of buyers) {
    const alias = (b.aliases || []).find(a => a && text.includes(a));
    if (alias) { const s = text.indexOf(alias); scores.push({ id: b.id, score: 1, start: s, end: s + alias.length }); continue; }
    const words = b.name.split(/\s+/).filter(Boolean), wts = words.map(w => (GENERIC.has(w.toLowerCase()) ? 1 : 2)), tot = wts.reduce((a, c) => a + c, 0);
    let got = 0, start = 1e9, end = -1; const usedTok = new Set<number>();
    words.forEach((w, wi) => {
      const ti = toks.findIndex((t, i) => !usedTok.has(i) && t.num === null && wordMatches(t, w));
      if (ti >= 0) { usedTok.add(ti); got += wts[wi]; start = Math.min(start, toks[ti].start); end = Math.max(end, toks[ti].end); }
    });
    if (got > 0) scores.push({ id: b.id, score: got / tot, start, end });
  }
  if (!scores.length) return { id: null, cands: [], span: null };
  scores.sort((a, b) => b.score - a.score);
  const top = scores[0].score; if (top < 0.3) return { id: null, cands: [], span: null };
  const tied = scores.filter(s => top - s.score < 0.05);
  const span: [number, number] = [Math.min(...tied.map(s => s.start)), Math.max(...tied.map(s => s.end))];
  return tied.length === 1 ? { id: tied[0].id, cands: [tied[0].id], span } : { id: null, cands: tied.map(s => s.id), span };
}

type Kind = { kind: 'd' | 'w' | 'm'; v: number };
function runValue(run: Kind[]): number {
  let total = 0, cur = 0;
  for (const t of run) {
    if (t.kind === 'd' || t.kind === 'w') cur += t.v;
    else if (t.v >= 1000) { total += (cur || 1) * t.v; cur = 0; } else cur = (cur || 1) * t.v;
  }
  return total + cur;
}

export const parseUtterance: Understand = (input, ctx) => {
  const raw = input.text || '';
  const conf = input.confidence ?? 0.9;
  const text = normDigits(raw);
  const toks = tokenize(text), used = new Set<number>(), keys = toks.map(t => t.key);
  const has = (set: Set<string>) => keys.some(k => inSet(set, k));
  const numAt = (i: number): number | null => { const t = toks[i]; if (!t) return null; if (t.num !== null) return t.num; const v = lookup(NUMW, t.key); return v ?? null; };

  /* credit days: "30 din", "30 દિવસની", "30 ka credit", "credit 30" */
  let days: { v: number; start: number; end: number } | null = null;
  for (let i = 0; i < toks.length && !days; i++) {
    const v = numAt(i); if (v == null) continue;
    const n1 = keys[i + 1], n2 = keys[i + 2];
    if (n1 && (inSet(DAYW, n1) || inSet(CREDW, n1))) { days = { v, start: toks[i].start, end: toks[i + 1].end }; used.add(i); used.add(i + 1); }
    else if (n2 && inSet(CREDW, n2) && /^(ka|ki|ke|no|nu|का|की|के)$/.test(n1 || '')) { days = { v, start: toks[i].start, end: toks[i + 2].end }; used.add(i); used.add(i + 1); used.add(i + 2); }
    else if (i > 0 && inSet(CREDW, keys[i - 1]) && toks[i].num !== null && v <= 365) { days = { v, start: toks[i - 1].start, end: toks[i].end }; used.add(i); used.add(i - 1); }
  }

  /* date: "27 tarikh", weekday, kal/parso/aaj, agle hafte */
  let date: { iso: ISODate; start: number; end: number } | null = null;
  for (let i = 0; i < toks.length && !date; i++) {
    if (toks[i].num !== null && keys[i + 1] && inSet(TARIKH, keys[i + 1]) && toks[i].num! >= 1 && toks[i].num! <= 31) {
      const d = fromISO(ctx.today); d.setDate(toks[i].num!); if (toISO(d) <= ctx.today) d.setMonth(d.getMonth() + 1);
      date = { iso: toISO(d), start: toks[i].start, end: toks[i + 1].end }; used.add(i); used.add(i + 1);
    }
  }
  const todayDow = fromISO(ctx.today).getDay();
  for (let i = 0; i < toks.length && !date; i++) {
    const k = keys[i]; let off: number | null = null; let end = toks[i].end;
    const abbr = ['sun', 'mon', 'tue', 'tues', 'wed', 'thu', 'thurs', 'fri', 'sat'].includes(k);
    const abbrOk = !abbr || /^(tak|by|on|ni|sudhi|se)$/.test(keys[i + 1] || '');
    const wd = lookup(WDMAP, k);
    const rel = lookup(RELD, k);
    if (wd !== undefined && !used.has(i) && abbrOk) off = ((wd - todayDow + 7) % 7) || 7;
    else if (rel !== undefined && !used.has(i)) off = rel;
    else if (inSet(NEXTW, k) && keys[i + 1] && inSet(WEEKW, keys[i + 1])) { off = 7; end = toks[i + 1].end; }
    if (off != null) { date = { iso: addDays(ctx.today, off), start: toks[i].start, end }; used.add(i); }
  }

  /* amount: runs of number tokens ("1 લાખ 20 હજાર", "forty thousand", "40k", "dedh lakh") */
  const kinds: (Kind | null)[] = toks.map((t, i) => {
    if (used.has(i)) return null;
    if (t.num !== null) return { kind: 'd', v: t.num };
    const f = lookup(FRAC, t.key) ?? FRAC[t.raw]; if (f !== undefined) return { kind: 'd', v: f };
    const m = lookup(MULT, t.key) ?? MULT[t.raw]; if (m !== undefined) return { kind: 'm', v: m };
    const w = lookup(NUMW, t.key); if (w !== undefined) return { kind: 'w', v: w };
    return null;
  });
  let amount: { v: number; start: number; end: number } | null = null;
  for (let i = 0; i < toks.length && !amount; i++) {
    if (!kinds[i]) continue;
    let j = i; const run: (Kind & { i: number })[] = [];
    while (j < toks.length && kinds[j]) { run.push({ ...(kinds[j] as Kind), i: j }); j++; }
    const hasMult = run.some(r => r.kind === 'm'), hasDigit = run.some(r => r.kind === 'd'), bigWord = run.some(r => r.kind === 'w' && r.v >= 10), hasNumber = run.some(r => r.kind !== 'm');
    const lonelyK = run.length === 1 && run[0].kind === 'm';
    const okRun = (hasDigit || (hasMult && hasNumber) || bigWord) && !lonelyK;
    const v = runValue(run);
    if (okRun && v > 0) { amount = { v: Math.round(v), start: toks[run[0].i].start, end: toks[run[run.length - 1].i].end }; run.forEach(r => used.add(r.i)); }
    i = j;
  }

  const b = matchBuyers(text, toks, ctx.buyers);

  /* yes / no */
  const hasNo = has(KW.no), yes = has(KW.yes) && !hasNo && keys.length <= 5, no = hasNo && keys.length <= 8;

  /* intent */
  const payK = has(KW.pay), saleK = has(KW.sale), remK = has(KW.remind), dispK = has(KW.dispute), promK = has(KW.promiseV);
  const koWord = keys.some(k => ['ko', 'to', 'को', 'ને'].includes(k)) || /ને(\s|$)/.test(text);
  const neWord = keys.some(k => ['ne', 'ने', 'એ'].includes(k)) || /[ેે]\s/.test(text);
  let intent: Intent | null = null;
  if (has(KW.undo) && keys.length <= 3) intent = 'undo';
  else if (dispK) intent = 'evidence';
  else if (remK) intent = 'remind';
  else if (has(KW.pendOwe) && (has(KW.pendWho) || (b.cands.length && keys.some(k => k === 'kitna' || k === 'kitne')))) intent = 'pending';
  else if (promK && (date || (!saleK && !payK && !amount && (days || b.cands.length)))) intent = 'promise';
  else if (payK && !saleK) intent = 'payment';
  else if (payK && saleK) intent = koWord && !neWord ? 'sale' : 'payment';
  else if (saleK) intent = 'sale';
  else if (b.cands.length && amount && !days) intent = neWord ? 'payment' : null;
  if (intent === 'promise' && !date && days) date = { iso: addDays(ctx.today, days.v), start: days.start, end: days.end };
  if (intent === 'pending') date = null;

  /* language of the speaker */
  const gu = /[઀-૿]/.test(text), dv = /[ऀ-ॿ]/.test(text);
  let lang: Lang | null = null, langSure = true;
  if (gu) lang = 'gu'; else if (dv) lang = 'hi';
  else {
    const g = keys.filter(k => GU_MARK.has(k)).length, h = keys.filter(k => HI_MARK.has(k)).length, e = keys.filter(k => EN_MARK.has(k)).length;
    if (g > h && g > 0) lang = 'gu'; else if (h >= e && h > 0) lang = 'hi'; else if (e > 0) lang = 'en'; else { lang = null; langSure = false; }
  }

  const meaningful = !!(intent || b.cands.length || amount || days || date || yes || no);
  const tags: Tag[] = [];
  const spans: { s: number; e: number; role: TagRole }[] = [];
  if (b.span) spans.push({ s: b.span[0], e: b.span[1], role: 'buyer' });
  if (amount) spans.push({ s: amount.start, e: amount.end, role: 'amount' });
  if (days) spans.push({ s: days.start, e: days.end, role: 'days' });
  if (date) spans.push({ s: date.start, e: date.end, role: 'date' });
  spans.sort((x, y) => x.s - y.s).forEach(sp => tags.push({ role: sp.role, text: text.slice(sp.s, sp.e) }));

  const need: Array<'buyer' | 'amount' | 'days' | 'date'> = intent ? ({ sale: ['buyer', 'amount', 'days'], payment: ['buyer', 'amount'], promise: ['buyer', 'date'], remind: ['buyer'], evidence: ['buyer'], pending: [], undo: [] } as const)[intent].slice() as Array<'buyer' | 'amount' | 'days' | 'date'> : [];
  const missing = need.filter(f => (f === 'buyer' && !b.id) || (f === 'amount' && !amount) || (f === 'days' && !days) || (f === 'date' && !date));

  return {
    text: raw, lang, langSure, intent, buyer: { id: b.id, cands: b.cands }, amount: amount ? amount.v : null, days: days ? days.v : null, date: date ? date.iso : null,
    yes, no, conf, meaningful, tags, missing, tokens: keys.length
  };
};
