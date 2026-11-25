/**
 * Web Speech API implementations of SpeechInput / SpeechOutput.
 * Recognition defaults to hi-IN, which handles Hindi, Hinglish and much spoken Gujarati/English.
 */
import type { Lang } from '../domain/types';
import type { ListenHandlers, SpeakOptions, SpeechErrorKind, SpeechInput, SpeechOutput } from './types';

/* Minimal typings for the (still prefixed) Web Speech recognition API. */
interface SRAlternative { transcript: string; confidence: number }
interface SRResult { isFinal: boolean; length: number; [i: number]: SRAlternative }
interface SREvent { resultIndex: number; results: { length: number; [i: number]: SRResult } }
interface SR {
  lang: string; interimResults: boolean; maxAlternatives: number; continuous: boolean;
  onresult: ((e: SREvent) => void) | null; onerror: ((e: { error: string }) => void) | null; onend: (() => void) | null;
  start(): void; stop(): void; abort(): void;
}
type SRCtor = new () => SR;

const ctor = (): SRCtor | undefined => {
  if (typeof window === 'undefined') return undefined;
  const w = window as unknown as { SpeechRecognition?: SRCtor; webkitSpeechRecognition?: SRCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
};

export const RECOGNITION_LANG = 'hi-IN';

export class WebSpeechInput implements SpeechInput {
  private rec: SR | null = null;
  get supported() { return !!ctor(); }

  start(lang: string, h: ListenHandlers): void {
    const C = ctor();
    if (!C) { h.onError?.('unsupported'); h.onEnd?.(); return; }
    this.abort();
    const rec = new C();
    rec.lang = lang || RECOGNITION_LANG;
    rec.interimResults = true;
    rec.maxAlternatives = 3;
    rec.continuous = false;
    let finalAlts: SRAlternative[] | null = null;
    let error: SpeechErrorKind | null = null;
    rec.onresult = e => {
      let interim = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) { finalAlts = Array.from({ length: r.length }, (_, k) => r[k]); }
        else interim += r[0].transcript;
      }
      if (interim) h.onInterim?.(interim);
    };
    rec.onerror = e => {
      error = e.error === 'not-allowed' || e.error === 'service-not-allowed' ? 'not-allowed'
        : e.error === 'no-speech' ? 'no-speech' : e.error === 'network' ? 'network' : e.error === 'aborted' ? 'aborted' : 'other';
    };
    rec.onend = () => {
      this.rec = null;
      const alts = finalAlts as SRAlternative[] | null;
      if (alts && alts.length && alts[0].transcript.trim()) {
        // Chrome reports 0 confidence on some alternatives; treat missing as "fairly sure"
        h.onResult({ alternatives: alts.map((a, i) => ({ text: a.transcript.trim(), confidence: a.confidence || (i === 0 ? 0.8 : 0.5) })) });
      } else if (error !== 'aborted') h.onError?.(error ?? 'no-speech');
      h.onEnd?.();
    };
    this.rec = rec;
    try { rec.start(); } catch { this.rec = null; h.onError?.('other'); h.onEnd?.(); }
  }

  stop() { try { this.rec?.stop(); } catch { /* ignore */ } }
  abort() { try { this.rec?.abort(); } catch { /* ignore */ } this.rec = null; }
}

const TTS_LANG: Record<Lang, string> = { hi: 'hi-IN', gu: 'gu-IN', en: 'en-IN' };

export class WebSpeechOutput implements SpeechOutput {
  private gen = 0;
  get supported() { return typeof window !== 'undefined' && 'speechSynthesis' in window; }

  private voiceFor(lang: Lang): SpeechSynthesisVoice | null {
    const vs = window.speechSynthesis.getVoices();
    const want = TTS_LANG[lang].toLowerCase();
    const pick = (code: string) => vs.find(v => v.lang.replace('_', '-').toLowerCase() === code) ?? vs.find(v => v.lang.toLowerCase().startsWith(code.slice(0, 2)));
    // Gujarati voices are rare: fall back to Hindi, which reads Gujarati-in-Roman reasonably
    return pick(want) ?? (lang === 'gu' ? pick('hi-in') : null) ?? null;
  }

  speak(text: string, lang: Lang, opts: SpeakOptions = {}): Promise<void> {
    if (!this.supported || !text.trim()) return Promise.resolve();
    const synth = window.speechSynthesis;
    const g = ++this.gen;
    return new Promise(resolve => {
      try { synth.cancel(); } catch { /* ignore */ }
      const u = new SpeechSynthesisUtterance(text);
      const v = this.voiceFor(lang);
      u.lang = v?.lang ?? TTS_LANG[lang];
      if (v) u.voice = v;
      u.rate = 0.95;
      u.pitch = opts.voice === 'buyer' ? 0.75 : 1;
      let done = false;
      const finish = () => { if (!done) { done = true; clearTimeout(t); resolve(); } };
      // some browsers never fire onend; never block the app on speech
      const t = setTimeout(finish, 2500 + text.length * 90);
      u.onend = finish; u.onerror = finish;
      if (g === this.gen) synth.speak(u); else finish();
    });
  }

  cancel() { this.gen++; try { window.speechSynthesis.cancel(); } catch { /* ignore */ } }
}

/** Used when speech is unavailable (tests, old browsers): everything still works by tapping/typing. */
export class SilentSpeechOutput implements SpeechOutput {
  readonly supported = false;
  async speak() { /* no audio */ }
  cancel() { /* nothing */ }
}
