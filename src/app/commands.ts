/**
 * Application commands: pure functions (data, args) → new data. The store calls these and persists the result.
 */
import { addDays, diffDays } from '../domain/dates';
import { normaliseIndianMobile } from '../domain/phone';
import { allocatePayment, buyerBalance, dueDate, oldestFirst, openBillsOf, promiseStatus } from '../domain/rules';
import type { AppData, Buyer, ISODate, Lang, PaymentPromise, RecordSource, Reminder, ReminderChannelId } from '../domain/types';
import type { PaymentExportRow } from '../integrations/books/types';
import type { ParsedImport } from '../integrations/books/fileImport';
import { key } from '../voice/normalize';
import { partMatches } from '../voice/names';

const clone = (d: AppData): AppData => structuredClone(d);
const nextId = (d: AppData, prefix: string) => `${prefix}-${++d.seq}`;

function newBuyer(d: AppData, name: string, source: RecordSource, lang: Lang, phone?: string): Buyer {
  const b: Buyer = { id: nextId(d, 'b'), name: name.trim(), aliases: [], preferredLang: lang, createdOn: d.today, source };
  const p = normaliseIndianMobile(phone);
  if (p) b.phone = p;
  d.buyers.push(b);
  return b;
}

export function addSale(data: AppData, a: { buyerId?: string; newBuyerName?: string; newBuyerPhone?: string; amount: number; creditDays: number; saleDate: ISODate; newBuyerLang?: Lang }): { data: AppData; billId: string; buyerId: string } {
  const d = clone(data);
  const buyerId = a.buyerId ?? newBuyer(d, a.newBuyerName!, 'voice', a.newBuyerLang ?? 'hi', a.newBuyerPhone).id;
  const id = nextId(d, 'bill');
  d.bills.push({ id, buyerId, billNo: `MUN/${d.today.slice(0, 4)}/${String(d.seq).padStart(4, '0')}`, date: a.saleDate, creditDays: a.creditDays, dueDate: dueDate(a.saleDate, a.creditDays), amount: a.amount, source: 'voice', createdOn: d.today });
  return { data: d, billId: id, buyerId };
}

/** Records a payment and applies it oldest bill first. */
export function addPayment(data: AppData, a: { buyerId: string; amount: number; source?: RecordSource }): { data: AppData; paymentId: string } {
  const d = clone(data);
  const { allocations, unapplied } = allocatePayment(a.amount, openBillsOf(d, a.buyerId));
  const id = nextId(d, 'pay');
  d.payments.push({ id, buyerId: a.buyerId, date: d.today, amount: a.amount, allocations, unapplied, source: a.source ?? 'voice' });
  return { data: d, paymentId: id };
}

export function addPromise(data: AppData, a: { buyerId: string; promiseDate: ISODate; quote: string; via: 'voice' | 'reply' | 'manual' }): AppData {
  const d = clone(data);
  d.promises.push({ id: nextId(d, 'prm'), buyerId: a.buyerId, madeOn: d.today, promisedDate: a.promiseDate, amountDue: buyerBalance(d, a.buyerId), quote: a.quote, followUpDate: addDays(a.promiseDate, 1), via: a.via });
  return d;
}

export function addReminder(data: AppData, a: Omit<Reminder, 'id' | 'date'>): AppData {
  const d = clone(data);
  d.reminders.push({ ...a, id: nextId(d, 'rem'), date: d.today });
  return d;
}

export function setBuyerLang(data: AppData, buyerId: string, lang: Lang): AppData {
  const d = clone(data);
  const b = d.buyers.find(x => x.id === buyerId);
  if (b) b.preferredLang = lang;
  return d;
}

/** Sets or clears a buyer's mobile. `phone` must already be normalised (91XXXXXXXXXX), or undefined to clear it. */
export function setBuyerPhone(data: AppData, buyerId: string, phone: string | undefined): AppData {
  const d = clone(data);
  const b = d.buyers.find(x => x.id === buyerId);
  if (b) { if (phone) b.phone = phone; else delete b.phone; }
  return d;
}

/** Owner name, business name, UPI ID (Settings). */
export function setBusiness(data: AppData, patch: Partial<AppData['business']>): AppData {
  const d = clone(data);
  d.business = { ...d.business, ...patch };
  if (!d.business.upiId) delete d.business.upiId;
  return d;
}

export function advanceDay(data: AppData, n = 1): AppData {
  return { ...clone(data), today: addDays(data.today, n) };
}

/* ---------------- import ---------------- */

/** Find an existing buyer by name (exact or close spelling). */
export function findBuyerByName(data: AppData, name: string): Buyer | undefined {
  const k = key(name.replace(/\s+/g, ''));
  return data.buyers.find(b => key(b.name.replace(/\s+/g, '')) === k) ??
    data.buyers.find(b => { const a = b.name.split(/\s+/).map(key), c = name.split(/\s+/).map(key); return a.length === c.length && a.every((p, i) => partMatches(c[i], p)); });
}

export type ImportMode = 'replace' | 'add';

export interface ImportOutcome {
  data: AppData;
  /** bills added to the ledger */
  bills: number;
  /** distinct buyers those bills belong to */
  buyers: number;
  /** sum of the bills added */
  total: number;
  /** "add" mode only: rows skipped because the buyer already has that bill number in DueNote */
  duplicates: number;
  /** buyers touched by the import */
  buyerIds: string[];
}

const billKey = (buyerName: string, billNo: string) => `${key(buyerName.replace(/\s+/g, ''))}|${billNo.trim().toLowerCase()}`;

/** Bill numbers DueNote already has, per buyer name. */
export function existingBillKeys(data: AppData): Set<string> {
  const name = new Map(data.buyers.map(b => [b.id, b.name]));
  return new Set(data.bills.map(b => billKey(name.get(b.buyerId) ?? '', b.billNo)));
}

/** How many file rows "add" mode would skip as already imported. */
export function countDuplicates(data: AppData, parsed: ParsedImport): number {
  const existing = existingBillKeys(data);
  return parsed.rows.filter(r => r.billNo && existing.has(billKey(r.buyerName, r.billNo))).length;
}

/**
 * Turns a parsed file into ledger records: every row becomes a Bill (several rows for one buyer = several bills).
 *  - replace: buyers, bills, payments, promises and reminders are cleared first (business, settings and clock are kept)
 *  - add: rows go to the matching buyer (by name) or a new one; a bill number that buyer already has is skipped
 */
export function applyImport(data: AppData, parsed: ParsedImport, mode: ImportMode, defaultLang: Lang): ImportOutcome {
  const d = clone(data);
  if (mode === 'replace') { d.buyers = []; d.bills = []; d.payments = []; d.promises = []; d.reminders = []; }
  const existing = mode === 'add' ? existingBillKeys(d) : new Set<string>();
  const touched = new Set<string>();
  let bills = 0, total = 0, duplicates = 0;
  for (const r of parsed.rows) {
    if (r.billNo && existing.has(billKey(r.buyerName, r.billNo))) { duplicates++; continue; }
    let b = findBuyerByName(d, r.buyerName);
    if (!b) b = newBuyer(d, r.buyerName, parsed.source, r.lang ?? defaultLang, r.phone);
    else if (r.phone && !b.phone) b.phone = r.phone;
    const id = nextId(d, 'bill');
    const billNo = r.billNo || `IMP/${d.today.slice(0, 4)}/${String(d.seq).padStart(4, '0')}`;
    d.bills.push({ id, buyerId: b.id, billNo, date: r.billDate, creditDays: Math.max(0, diffDays(r.dueDate, r.billDate)), dueDate: r.dueDate, amount: r.amount, source: parsed.source, createdOn: d.today });
    if (r.billNo) existing.add(billKey(r.buyerName, r.billNo));
    touched.add(b.id); bills++; total += r.amount;
  }
  return { data: d, bills, buyers: touched.size, total, duplicates, buyerIds: [...touched] };
}

/** Payments recorded in DueNote (not ones that came from the books), ready for an accounting export. */
export function paymentExportRows(data: AppData): PaymentExportRow[] {
  const billNo = (id: string) => data.bills.find(b => b.id === id)?.billNo ?? id;
  return data.payments.filter(p => p.source === 'voice' || p.source === 'manual').sort((a, b) => a.date.localeCompare(b.date))
    .map(p => ({ paymentId: p.id, date: p.date, buyerName: data.buyers.find(b => b.id === p.buyerId)?.name ?? p.buyerId, amount: p.amount, billNos: p.allocations.map(a => billNo(a.billId)) }));
}

/** Oldest unpaid bill + total, used to write the reminder. */
export function reminderFacts(data: AppData, buyerId: string) {
  const open = oldestFirst(openBillsOf(data, buyerId).map(o => o.bill));
  return { total: buyerBalance(data, buyerId), oldest: open[0] ?? null, promise: latestUnkeptPromise(data, buyerId) };
}

/** The buyer's most recent promise that has not been kept (open or broken), for the reminder text. */
export function latestUnkeptPromise(data: AppData, buyerId: string): PaymentPromise | null {
  const list = data.promises.filter(p => p.buyerId === buyerId && promiseStatus(p, data.payments, data.today) !== 'kept')
    .sort((a, b) => b.madeOn.localeCompare(a.madeOn) || b.promisedDate.localeCompare(a.promisedDate));
  return list[0] ?? null;
}

export type { ReminderChannelId };
