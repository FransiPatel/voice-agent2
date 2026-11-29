/**
 * Script-agnostic normalisation. Devanagari and Gujarati are transliterated to a rough Latin form,
 * then everything is folded with `key()` so that "chalis / chaalees / चालीस / ચાલીસ" collide on purpose.
 */

const V_IND: Record<string, string> = {
  'अ': 'a', 'आ': 'aa', 'इ': 'i', 'ई': 'i', 'उ': 'u', 'ऊ': 'u', 'ऋ': 'ri', 'ए': 'e', 'ऐ': 'ai', 'ओ': 'o', 'औ': 'au', 'ऑ': 'o', 'ऍ': 'e', 'ऎ': 'e', 'ऒ': 'o',
};
const MATRA: Record<string, string> = {
  'ा': 'aa', 'ि': 'i', 'ी': 'i', 'ु': 'u', 'ू': 'u', 'ृ': 'ri', 'े': 'e', 'ै': 'ai', 'ो': 'o', 'ौ': 'au', 'ॅ': 'e', 'ॉ': 'o', 'ॆ': 'e', 'ॊ': 'o',
};
const CONS: Record<string, string> = {
  'क': 'k', 'ख': 'kh', 'ग': 'g', 'घ': 'gh', 'ङ': 'n', 'च': 'ch', 'छ': 'chh', 'ज': 'j', 'झ': 'jh', 'ञ': 'n',
  'ट': 't', 'ठ': 'th', 'ड': 'd', 'ढ': 'dh', 'ण': 'n', 'त': 't', 'थ': 'th', 'द': 'd', 'ध': 'dh', 'न': 'n',
  'प': 'p', 'फ': 'ph', 'ब': 'b', 'भ': 'bh', 'म': 'm', 'य': 'y', 'र': 'r', 'ल': 'l', 'ळ': 'l', 'व': 'v',
  'श': 'sh', 'ष': 'sh', 'स': 's', 'ह': 'h',
  'क़': 'q', 'ख़': 'kh', 'ग़': 'g', 'ज़': 'z', 'ड़': 'r', 'ढ़': 'rh', 'फ़': 'f', 'य़': 'y',
};
const NUKTA_MAP: Record<string, string> = { 'ज': 'z', 'फ': 'f', 'ड': 'r', 'ढ': 'rh', 'क': 'q', 'ख': 'kh', 'ग': 'g' };
const VIRAMA = '्', NUKTA = '़', ANUSVARA = 'ं', CANDRA = 'ँ', VISARGA = 'ः';

/** Gujarati block mirrors Devanagari at +0x180 for nearly every letter. */
function gujToDev(s: string): string {
  let out = '';
  for (const ch of s) {
    const c = ch.codePointAt(0)!;
    out += c >= 0x0a80 && c <= 0x0aff ? String.fromCodePoint(c - 0x180) : ch;
  }
  return out;
}

export const hasDevanagari = (s: string) => /[ऀ-ॿ]/.test(s);
export const hasGujarati = (s: string) => /[઀-૿]/.test(s);
export const isNative = (s: string) => hasDevanagari(s) || hasGujarati(s);

/** Rough Indic → Latin transliteration (inherent "a", final-schwa deletion). Good enough for matching. */
export function translit(word: string): string {
  const s = gujToDev(word.normalize('NFC'));
  if (!hasDevanagari(s)) return s;
  const chars = [...s];
  let out = '';
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    if (V_IND[ch] !== undefined) { out += V_IND[ch]; continue; }
    if (ch === ANUSVARA || ch === CANDRA) { out += 'n'; continue; }
    if (ch === VISARGA) { out += 'h'; continue; }
    let base = CONS[ch];
    if (base === undefined) { if (MATRA[ch] === undefined && ch !== VIRAMA && ch !== NUKTA) out += ch; continue; }
    if (chars[i + 1] === NUKTA) { base = NUKTA_MAP[ch] ?? base; i++; }
    const next = chars[i + 1];
    if (next === VIRAMA) { out += base; i++; continue; }
    if (next !== undefined && MATRA[next] !== undefined) { out += base + MATRA[next]; i++; continue; }
    // inherent schwa, dropped at the end of a word ("राम" → "ram")
    const atEnd = next === undefined || !(CONS[next] !== undefined || V_IND[next] !== undefined || next === ANUSVARA || next === CANDRA);
    out += atEnd && i > 0 ? base : base + 'a';
  }
  return out;
}

/** Human-readable Latin for display/speech ("betaalis" → "betalis"). */
export function romanize(word: string): string {
  return translit(word).replace(/aa/g, 'a').replace(/ii/g, 'i').replace(/uu/g, 'u');
}

/**
 * Matching key. Folds aspiration, doubled letters and common spelling variants:
 * chalis/chaalees/चालीस → "kalis", hazaar/hajar/हज़ार → "hajar", friday → "priday".
 */
export function key(word: string): string {
  let w = translit(word).toLowerCase();
  w = w.replace(/[^a-z0-9.]/g, '');
  if (/^\d/.test(w)) return w;
  return w
    .replace(/([ckgbpdjt])h+/g, '$1')
    .replace(/aa/g, 'a').replace(/ee/g, 'i').replace(/oo/g, 'u').replace(/ii/g, 'i').replace(/uu/g, 'u')
    .replace(/w/g, 'v').replace(/z/g, 'j').replace(/c/g, 'k').replace(/q/g, 'k').replace(/f/g, 'p').replace(/y/g, 'i')
    .replace(/(.)\1+/g, '$1');
}

/** Consonant skeleton, used as a second fuzzy signal for names ("traders" ≈ "tredars"). */
export function skeleton(k: string): string {
  return k.replace(/[aeiou]/g, '');
}

export function levenshtein(a: string, b: string): number {
  const m = a.length, n = b.length;
  if (!m) return n; if (!n) return m;
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[n];
}

/** Convert Devanagari / Gujarati digits to ASCII (length-preserving, so text offsets stay valid). */
export function asciiDigits(s: string): string {
  return s.replace(/[०-९]/g, c => String(c.charCodeAt(0) - 0x966)).replace(/[૦-૯]/g, c => String(c.charCodeAt(0) - 0xae6));
}

export interface Token {
  raw: string;
  /** normalised key */
  k: string;
  start: number;
  end: number;
  /** numeric value when the token is written in digits */
  num?: number;
}

/** Split text into word / number tokens with offsets into the original string. */
export function tokenize(text: string): Token[] {
  const src = asciiDigits(text);
  const re = /\d[\d,]*(?:\.\d+)?|[\p{L}\p{M}]+/gu;
  const out: Token[] = [];
  for (const m of src.matchAll(re)) {
    let raw = m[0];
    const start = m.index!;
    if (/^\d/.test(raw)) {
      raw = raw.replace(/,+$/, '');
      const v = Number(raw.replace(/,/g, ''));
      out.push({ raw: text.slice(start, start + raw.length), k: String(v), start, end: start + raw.length, num: v });
    } else {
      out.push({ raw: text.slice(start, start + raw.length), k: key(raw), start, end: start + raw.length });
    }
  }
  return out;
}

/** A keyword set; membership allows short glued suffixes on native-script words ("हज़ारका"). */
export class Lexicon {
  private set: Set<string>;
  /** keys of the words written in Devanagari / Gujarati */
  private nativeSet: Set<string>;
  constructor(words: string[]) {
    this.set = new Set(words.map(key).filter(Boolean));
    this.nativeSet = new Set(words.filter(isNative).map(key).filter(Boolean));
  }
  has(t: Token | string): boolean {
    const k = typeof t === 'string' ? key(t) : t.k;
    if (this.set.has(k)) return true;
    const native = typeof t !== 'string' && isNative(t.raw);
    // allow inflected forms: "shukravare", "aapshe", "હજારનો". A native-script word only inflects native-script keywords,
    // so "पैसा" (paisa) is not read as the English "pay".
    const maxExtra = native ? 4 : 2;
    const pool = native ? this.nativeSet : this.set;
    for (let i = k.length - 1; i >= Math.max(native ? 3 : 5, k.length - maxExtra); i--) if (pool.has(k.slice(0, i))) return true;
    return false;
  }
}

export class KeyMap<V> {
  private map = new Map<string, V>();
  add(words: string[], v: V) { for (const w of words) { const k = key(w); if (k) this.map.set(k, v); } return this; }
  /** Drop keys that collide with common particles (e.g. Gujarati "છ" = 6 folds to "ka"). */
  remove(words: string[]) { for (const w of words) this.map.delete(key(w)); return this; }
  get(t: Token | string, allowSuffix = true): V | undefined {
    const k = typeof t === 'string' ? key(t) : t.k;
    const hit = this.map.get(k);
    if (hit !== undefined || !allowSuffix) return hit;
    const native = typeof t !== 'string' && isNative(t.raw);
    const maxExtra = native ? 4 : 2;
    for (let i = k.length - 1; i >= Math.max(native ? 3 : 5, k.length - maxExtra); i--) { const v = this.map.get(k.slice(0, i)); if (v !== undefined) return v; }
    return undefined;
  }
}
