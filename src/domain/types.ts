/** Calendar date as YYYY-MM-DD. All domain date maths is done on these strings (no time zones). */
export type ISODate = string;

/** Languages DueNote speaks and writes reminders in. */
export type Lang = 'en' | 'hi' | 'gu';

/** Where a record came from. Imported bills keep their book of origin ("From Tally"). */
export type RecordSource = 'voice' | 'manual' | 'tally' | 'vyapar' | 'khatabook' | 'csv' | 'excel' | 'seed';

export interface Business {
  name: string;
  owner: string;
  city: string;
  phone: string;
  /** Owner's UPI ID (e.g. ramesh@okaxis), added to reminders when set. */
  upiId?: string;
}

export interface Buyer {
  id: string;
  name: string;
  /** Extra spellings people use, in any script ("Guptaji", "गुप्ता"). */
  aliases: string[];
  /** Indian mobile, digits only with country code: "919825011111". */
  phone?: string;
  /** Language reminders are written and spoken in. */
  preferredLang: Lang;
  createdOn: ISODate;
  source: RecordSource;
}

export interface Bill {
  id: string;
  buyerId: string;
  /** Bill / invoice number from the books. Used to detect duplicate imports. */
  billNo: string;
  date: ISODate;
  creditDays: number;
  dueDate: ISODate;
  amount: number;
  source: RecordSource;
  createdOn: ISODate;
}

export interface Allocation {
  billId: string;
  amount: number;
}

export interface Payment {
  id: string;
  buyerId: string;
  date: ISODate;
  amount: number;
  /** How the payment was applied, oldest bill first. */
  allocations: Allocation[];
  /** Part of the payment that did not fit any open bill (advance). */
  unapplied: number;
  source: RecordSource;
}

/** A buyer's promise to pay by a date. Named PaymentPromise to avoid clashing with JS Promise. */
export interface PaymentPromise {
  id: string;
  buyerId: string;
  madeOn: ISODate;
  promisedDate: ISODate;
  /** Balance owed when the promise was made; the promise is kept once this much is paid. */
  amountDue: number;
  /** The buyer's exact words, e.g. "Friday tak payment kar denge." */
  quote: string;
  followUpDate: ISODate;
  /** 'reply' = the owner entered the buyer's reply ("Buyer replied"). */
  via: 'voice' | 'reply' | 'manual' | 'seed';
}

export type ReminderChannelId = 'whatsapp';

/**
 * What we know about a reminder. DueNote only opens WhatsApp with the message ready; the owner presses Send there,
 * so delivery is never claimed.
 */
export type ReminderStatus = 'opened' | 'cancelled';

export interface Reminder {
  id: string;
  buyerId: string;
  date: ISODate;
  lang: Lang;
  channel: ReminderChannelId;
  status: ReminderStatus;
  text: string;
}

export type TimelineKind = 'bill' | 'payment' | 'reminder' | 'promise' | 'promise-broken' | 'promise-kept';

export interface TimelineEvent {
  date: ISODate;
  kind: TimelineKind;
  refId: string;
  amount?: number;
  /** Free text detail (quote, reminder status, bill number). */
  detail?: string;
  /** Sort key within a day. */
  order: number;
}

export type UiLang = Lang;

export interface Settings {
  uiLang: UiLang;
  muted: boolean;
}

/** Everything DueNote stores. One document, so a Repository can swap localStorage for an API. */
export interface AppData {
  version: 1;
  /** Demo clock. A real deployment would use the device date. */
  today: ISODate;
  business: Business;
  buyers: Buyer[];
  bills: Bill[];
  payments: Payment[];
  promises: PaymentPromise[];
  reminders: Reminder[];
  settings: Settings;
  seq: number;
}

/** Status shown on buyer cards: always colour plus a text label. */
export type BuyerStatus = 'no-bills' | 'paid' | 'due' | 'overdue' | 'promised' | 'promise-broken' | 'dispute-ready';
export type BillStatus = 'paid' | 'due' | 'overdue';
export type PromiseStatus = 'open' | 'kept' | 'broken';
