export type Lang = 'gu' | 'hi' | 'en';
export type ISODate = string; // yyyy-mm-dd

export interface Buyer { id: string; name: string; phone?: string; lang: Lang; /** names in other scripts, used when understanding speech */ aliases?: string[] }
/** One bill (credit sale). `amount` is what was billed, `paid` what has been applied to it so far. */
export interface Bill { id: string; buyerId: string; no: string; date: ISODate; creditDays: number; due: ISODate; amount: number; paid: number }
export interface Payment { id: string; buyerId: string; date: ISODate; amount: number; applied: string[]; /** money received beyond the balance, noted as advance */ advance?: number }
export interface Reminder { id: string; buyerId: string; date: ISODate; lang: Lang; text: string }
export type PromiseStatus = 'open' | 'kept' | 'broken' | 'replaced';
export interface BuyerPromise { id: string; buyerId: string; madeOn: ISODate; promisedDate: ISODate; quote: string; status: PromiseStatus; amountDue: number }

export type SourceKind = 'tally' | 'vyapar' | 'mybillbook' | 'khatabook' | 'excel' | 'notebook' | 'sample';
export interface Settings { businessName: string; ownerName: string; upi: string; lang: Lang; voiceOn: boolean }

export interface AppData {
  v: 1;
  buyers: Buyer[]; bills: Bill[]; payments: Payment[]; reminders: Reminder[]; promises: BuyerPromise[];
  settings: Settings;
  /** null until the owner has picked where their accounts live (first-launch screen) */
  source: { kind: SourceKind; at: ISODate } | null;
  seq: number;
}
