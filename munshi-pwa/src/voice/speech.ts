import type { Lang } from '../domain/types';
import { SPEECH_LANG } from '../i18n';

/* ---------- speech in (Web Speech API; falls back to typing when missing or blocked) ---------- */
type SRCtor = new () => SpeechRecognitionLike;
interface SpeechRecognitionLike {
  lang: string; interimResults: boolean; maxAlternatives: number; continuous: boolean;
  onresult: ((e: any) => void) | null; onerror: ((e: { error: string }) => void) | null; onend: (() => void) | null; onstart: (() => void) | null;
  start(): void; stop(): void; abort(): void;
}
const SR = (): SRCtor | null => (typeof window === 'undefined' ? null : ((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition || null));
export const speechInputSupported = () => !!SR();

export interface ListenHandlers {
  onStart(): void;
  onInterim(text: string): void;
  /** empty text means nothing was heard */
  onFinal(text: string, confidence: number): void;
  /** 'blocked' = permission denied or no service: switch to typing */
  onProblem(kind: 'blocked' | 'unsupported'): void;
  onEnd(): void;
}
export interface Listener { stop(): void; abort(): void }

export function listen(lang: Lang, h: ListenHandlers): Listener | null {
  const Ctor = SR(); if (!Ctor) { h.onProblem('unsupported'); return null; }
  const rec = new Ctor(); let finalText = '', conf = 0.85, err: string | null = null, done = false;
  rec.lang = SPEECH_LANG[lang]; rec.interimResults = true; rec.maxAlternatives = 1; rec.continuous = false;
  rec.onstart = () => h.onStart();
  rec.onresult = e => {
    let interim = '';
    for (let i = 0; i < e.results.length; i++) { const r = e.results[i]; if (r.isFinal) { finalText += r[0].transcript + ' '; conf = r[0].confidence || 0.85; } else interim += r[0].transcript; }
    h.onInterim((finalText + interim).trim());
  };
  rec.onerror = e => { err = e.error; };
  rec.onend = () => {
    if (done) return; done = true;
    if (err === 'not-allowed' || err === 'service-not-allowed' || err === 'audio-capture') { h.onProblem('blocked'); h.onEnd(); return; }
    h.onFinal(finalText.trim(), conf); h.onEnd();
  };
  try { rec.start(); } catch { h.onProblem('blocked'); return null; }
  return { stop: () => { try { rec.stop(); } catch { /* ignore */ } }, abort: () => { done = true; try { rec.abort(); } catch { /* ignore */ } h.onEnd(); } };
}

/* ---------- speech out ---------- */
export const speechOutputSupported = () => typeof window !== 'undefined' && 'speechSynthesis' in window;
function pickVoice(lang: string): SpeechSynthesisVoice | undefined {
  try { const vs = speechSynthesis.getVoices(); return vs.find(v => v.lang.replace('_', '-').toLowerCase() === lang.toLowerCase()) || vs.find(v => v.lang.toLowerCase().startsWith(lang.slice(0, 2))); } catch { return undefined; }
}
/** Speak text in the given language. Resolves when finished (or after a safety timeout). */
export function speak(text: string, lang: Lang, enabled: boolean): Promise<void> {
  return new Promise(res => {
    if (!enabled || !text || !speechOutputSupported()) return res();
    try {
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text), tag = SPEECH_LANG[lang]; u.lang = tag; const v = pickVoice(tag); if (v) u.voice = v; u.rate = 0.97;
      let fin = false; const end = () => { if (!fin) { fin = true; res(); } };
      u.onend = end; u.onerror = end; speechSynthesis.speak(u); setTimeout(end, Math.min(20000, 1500 + text.length * 80));
    } catch { res(); }
  });
}
export const stopSpeaking = () => { try { if (speechOutputSupported()) speechSynthesis.cancel(); } catch { /* ignore */ } };
