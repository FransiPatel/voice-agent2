/**
 * Application commands: pure functions (data, args) → new data. The store calls these and persists the result.
 */
import { addDays } from '../domain/dates';
import { allocatePayment, buyerBalance, dueDate, oldestFirst, openBillsOf } from '../domain/rules';
import type { AppData, Buyer, ISODate, Lang, RecordSource, Reminder, ReminderChannelId } from '../domain/types';
import type { ImportResult, ImportedBill, PaymentExportRow } from '../integrations/books/types';
import { key } from '../voice/normalize';
import { partMatches } from '../voice/names';

const clone = (d: AppData): AppData => structuredClone(d);
const nextId = (d: AppData, prefix: string) => `${prefix}-${++d.seq}`;

function newBuyer(d: AppData, name: string, source: RecordSource, lang: Lang, phone?: string): Buyer {
  const b: Buyer = { id: nextId(d, 'b'), name: name.trim(), aliases: [], phone: phone ? normalisePhone(phone) : undefined, preferredLang: lang, createdOn: d.today, source };
  d.buyers.push(b);
  return b;
}

const normalisePhone = (p: string) => { const digits = p.replace(/[^\d]/g, ''); return digits.length === 10 ? `91${digits}` : digits; };

export function addSale(data: AppData, a: { buyerId?: string; newBuyerName?: string; amount: number; creditDays: number; saleDate: ISODate; newBuyerLang?: Lang }): { data: AppData; billId: string; buyerId: string } {
  const d = clone(data);
  const buyerId = a.buyerId ?? newBuyer(d, a.newBuyerName!, 'voice', a.newBuyerLang ?? 'hi').id;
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

export function addPromise(data: AppData, a: { buyerId: string; promiseDate: ISODate; quote: string; via: 'voice' | 'call' | 'manual' }): AppData {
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

export function advanceDay(data: AppData, n = 1): AppData {
  return { ...clone(data), today: addDays(data.today, n) };
}

/* ---------------- import ---------------- */

export type PreviewStatus = 'new' | 'duplicate';
export interface PreviewRow { bill: ImportedBill; status: PreviewStatus; buyerId?: string; newBuyer: boolean }

/** Find an existing buyer by name (exact or close spelling). */
export function findBuyerByName(data: AppData, name: string): Buyer | undefined {
  const k = key(name.replace(/\s+/g, ''));
  return data.buyers.find(b => key(b.name.replace(/\s+/g, '')) === k) ??
    data.buyers.find(b => { const a = b.name.split(/\s+/).map(key), c = name.split(/\s+/).map(key); return a.length === c.length && a.every((p, i) => partMatches(c[i], p)); });
}

/** Mark duplicates by bill number (against existing bills and earlier rows of the same file). */
export function previewImport(data: AppData, result: ImportResult): PreviewRow[] {
  const existing = new Set(data.bills.map(b => b.billNo.trim().toLowerCase()));
  const seen = new Set<string>();
  return result.bills.map(bill => {
    const no = bill.billNo.trim().toLowerCase();
    const dup = existing.has(no) || seen.has(no);
    seen.add(no);
    const buyer = findBuyerByName(data, bill.buyerName);
    return { bill, status: dup ? 'duplicate' : 'new', buyerId: buyer?.id, newBuyer: !buyer };
  });
}

export function commitImport(data: AppData, result: ImportResult, rows: PreviewRow[]): { data: AppData; added: number } {
  const d = clone(data);
  let added = 0;
  for (const r of rows) {
    if (r.status !== 'new') continue;
    let buyerId = r.buyerId ?? findBuyerByName(d, r.bill.buyerName)?.id;
    if (!buyerId) buyerId = newBuyer(d, r.bill.buyerName, result.source, 'hi', r.bill.phone).id;
    else if (r.bill.phone) { const b = d.buyers.find(x => x.id === buyerId)!; b.phone ??= normalisePhone(r.bill.phone); }
    d.bills.push({ id: nextId(d, 'bill'), buyerId, billNo: r.bill.billNo, date: r.bill.date, creditDays: r.bill.creditDays, dueDate: r.bill.dueDate, amount: r.bill.amount, source: result.source, createdOn: d.today });
    added++;
  }
  return { data: d, added };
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
  return { total: buyerBalance(data, buyerId), oldest: open[0] ?? null };
}

export type { ReminderChannelId };
