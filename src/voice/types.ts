import type { ISODate, Lang } from '../domain/types';

/* ---------------- speech I/O interfaces ---------------- */

export interface RecognitionAlternative {
  text: string;
  /** 0–1. Typed input is 1. */
  confidence: number;
}

export interface RecognitionResult {
  alternatives: RecognitionAlternative[];
}

export type SpeechErrorKind = 'not-allowed' | 'no-speech' | 'network' | 'aborted' | 'unsupported' | 'other';

export interface ListenHandlers {
  onInterim?(text: string): void;
  onResult(result: RecognitionResult): void;
  onError?(kind: SpeechErrorKind): void;
  onEnd?(): void;
}

/** Microphone → text. Web Speech today; a cloud ASR (e.g. for Gujarati) can implement the same interface. */
export interface SpeechInput {
  readonly supported: boolean;
  start(lang: string, handlers: ListenHandlers): void;
  stop(): void;
  abort(): void;
}

export interface SpeakOptions {
  /** 'buyer' is used on the simulated call so the other party sounds different. */
  voice?: 'duenote' | 'buyer';
}

/** Text → speech. */
export interface SpeechOutput {
  readonly supported: boolean;
  speak(text: string, lang: Lang, opts?: SpeakOptions): Promise<void>;
  cancel(): void;
}

/* ---------------- parser output ---------------- */

export type Intent = 'sale' | 'payment' | 'promise' | 'reminder' | 'overdue' | 'dispute' | 'export' | 'undo' | 'none';

export type Script = 'latin' | 'native';

export type BuyerMatch =
  | { status: 'one'; buyerId: string }
  | { status: 'many'; buyerIds: string[] }
  | { status: 'unknown'; name: string }
  | { status: 'none' };

export interface AmountField {
  value: number;
  /** Similar-sounding alternatives the owner should choose between ("₹14,000 ya ₹40,000?"). */
  choices?: number[];
}

export type HighlightRole = 'buyer' | 'amount' | 'days' | 'date' | 'intent';

export interface Highlight {
  start: number;
  end: number;
  role: HighlightRole;
}

export interface ParsedFields {
  buyer: BuyerMatch;
  amount?: AmountField;
  creditDays?: number;
  /** when goods were given (past) */
  saleDate?: ISODate;
  /** when the buyer will pay (future) */
  promiseDate?: ISODate;
  /** a bare number (no unit) — used when DueNote just asked for an amount or days */
  bareNumber?: number;
  /** "pehla / doosra" when choosing between options */
  ordinal?: number;
}

export interface ParseResult {
  text: string;
  intent: Intent;
  fields: ParsedFields;
  yes: boolean;
  no: boolean;
  /** 0–1; combines recogniser confidence with how much of the sentence was understood */
  confidence: number;
  language: Lang;
  script: Script;
  /** true when the language could not be told from the words (e.g. "40,000") */
  languageGuessed: boolean;
  highlights: Highlight[];
}

export interface ParseContext {
  buyers: { id: string; name: string; aliases: string[] }[];
  today: ISODate;
  /** what DueNote just asked for, so a bare "tees" can be read as days */
  expect?: 'amount' | 'days' | 'date' | 'buyer' | 'yesno' | 'choice';
  /** language to fall back on when the words don't tell */
  fallbackLang: Lang;
}
