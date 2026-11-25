import { GENERIC_NAME_WORDS, HONORIFIC_SUFFIXES, STOPWORDS } from './lexicon';
import { isNative, key, levenshtein, skeleton, tokenize, type Token } from './normalize';
import type { BuyerMatch } from './types';

const GENERIC_KEYS = GENERIC_NAME_WORDS.map(key);
/** Generic company words, fuzzily (so "ट्रेडर्स" → "tredars" still counts as "traders"). */
export const isGenericPart = (p: string) => GENERIC_KEYS.some(g => partMatches(p, g));

/** "guptaji" → "gupta", "rameshbhai" → "ramesh" (on normalised keys). */
export function stripHonorific(k: string): string {
  for (const s of HONORIFIC_SUFFIXES.map(key)) if (k.length > s.length + 3 && k.endsWith(s)) return k.slice(0, -s.length);
  return k;
}

/** Fuzzy equality of two normalised name parts. */
export function partMatches(spoken: string, part: string): boolean {
  const a = stripHonorific(spoken), b = part;
  if (a === b) return true;
  if (a.length < 3 || b.length < 3) return false;
  const L = Math.max(a.length, b.length);
  if (Math.min(a.length, b.length) >= 4 && skeleton(a) === skeleton(b) && skeleton(a).length >= 3) return true;
  if (Math.min(a.length, b.length) < 4) return false;
  const d = levenshtein(a, b);
  return L >= 7 ? d <= 2 : L >= 5 ? d <= 1 : false;
}

interface Candidate { id: string; distinctive: number; total: number; indices: Set<number> }

/**
 * Match the sentence against known buyers. Never guesses:
 *  - generic words ("Traders", "Industries") alone never pick a buyer
 *  - two equally good matches → "many" (Munshi asks which)
 *  - no match but a name-like phrase → "unknown" (Munshi offers to add a new buyer)
 */
export function matchBuyer(tokens: Token[], buyers: { id: string; name: string; aliases: string[] }[], reserved: Set<number>): { match: BuyerMatch; indices: number[] } {
  const cands: Candidate[] = [];
  for (const b of buyers) {
    let best: Candidate | null = null;
    for (const variant of [b.name, ...b.aliases]) {
      const parts = tokenize(variant).map(t => t.k).filter(Boolean);
      const c: Candidate = { id: b.id, distinctive: 0, total: 0, indices: new Set() };
      for (const p of parts) {
        const hit = tokens.findIndex((t, i) => !reserved.has(i) && t.num === undefined && partMatches(t.k, p));
        if (hit < 0) continue;
        c.total++; c.indices.add(hit);
        if (!isGenericPart(p)) c.distinctive++;
      }
      if (!best || c.distinctive > best.distinctive || (c.distinctive === best.distinctive && c.total > best.total)) best = c;
    }
    if (best && best.distinctive > 0) cands.push(best);
  }
  if (cands.length) {
    const top = Math.max(...cands.map(c => c.distinctive * 10 + c.total));
    const winners = cands.filter(c => c.distinctive * 10 + c.total === top);
    const indices = [...new Set(winners.flatMap(c => [...c.indices]))];
    if (winners.length === 1) return { match: { status: 'one', buyerId: winners[0].id }, indices };
    return { match: { status: 'many', buyerIds: winners.map(c => c.id) }, indices };
  }
  const name = guessName(tokens, reserved);
  return name ? { match: { status: 'unknown', name: name.text }, indices: name.indices } : { match: { status: 'none' }, indices: [] };
}

/** The longest run of words that are not keywords, numbers or stopwords — likely a new buyer's name. */
function guessName(tokens: Token[], reserved: Set<number>): { text: string; indices: number[] } | null {
  let best: number[] = [], cur: number[] = [];
  // must look like a word (has a vowel): "shhh krrr" is noise, not a name
  const ok = (t: Token, i: number) => !reserved.has(i) && t.num === undefined && !STOPWORDS.has(t) && t.k.length >= 2 && /[aeiou]/.test(t.k);
  tokens.forEach((t, i) => {
    if (ok(t, i)) { cur.push(i); if (cur.length > best.length) best = [...cur]; }
    else cur = [];
  });
  best = best.slice(0, 4);
  // a single short word is too weak to be a name
  if (!best.length || (best.length === 1 && tokens[best[0]].k.length < 4)) return null;
  const text = best.map(i => tokens[i].raw).map(w => isNative(w) ? w : w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
  return { text, indices: best };
}
