import type { AppData, Bill, Buyer, BuyerPromise, ISODate, Lang, Reminder, SourceKind } from './types';
import { addDays, diffDays, fmtDate } from '../lib/dates';
import { inr } from '../lib/money';
import type { ImportResult } from '../import/types';

/* ---------------- reading the ledger ---------------- */
export const buyerById = (d: AppData, id: string): Buyer | undefined => d.buyers.find(b => b.id === id);
export const billsOf = (d: AppData, id: string) => d.bills.filter(b => b.buyerId === id);
export const openBills = (d: AppData, id: string): Bill[] => billsOf(d, id).filter(b => b.amount - b.paid > 0).sort((a, b) => a.due.localeCompare(b.due));
export const balanceOf = (d: AppData, id: string): number => openBills(d, id).reduce((s, b) => s + b.amount - b.paid, 0);
export const lateDaysOf = (d: AppData, id: string, today: ISODate): number => { const o = openBills(d, id).filter(b => b.due < today); return o.length ? diffDays(today, o[0].due) : 0; };
export const brokenCount = (d: AppData, id: string): number => d.promises.filter(p => p.buyerId === id && p.status === 'broken').length;
export const openPromise = (d: AppData, id: string): BuyerPromise | undefined => d.promises.find(p => p.buyerId === id && p.status === 'open');
export const remindersOf = (d: AppData, id: string): Reminder[] => d.reminders.filter(r => r.buyerId === id).sort((a, b) => b.date.localeCompare(a.date));
export const usualBill = (d: AppData, id: string): number => { const a = billsOf(d, id); return a.length ? a.reduce((s, b) => s + b.amount, 0) / a.length : 0; };

export type BadgeKind = 'broken' | 'promise' | 'late' | 'soon' | 'paid';
export interface BuyerView { buyer: Buyer; balance: number; late: number; broken: number; promise?: BuyerPromise; nextDue: ISODate | null; badge: BadgeKind; reminders: number; lastReminder?: ISODate }
/** The card shows ONE badge, chosen by priority: broken > promise > late > soon > paid. */
export function viewOf(d: AppData, id: string, today: ISODate): BuyerView {
  const buyer = buyerById(d, id)!, balance = balanceOf(d, id), late = lateDaysOf(d, id, today), broken = brokenCount(d, id), promise = openPromise(d, id);
  const next = openBills(d, id).find(b => b.due >= today);
  const rem = remindersOf(d, id);
  const badge: BadgeKind = balance === 0 ? 'paid' : broken > 0 ? 'broken' : promise ? 'promise' : late > 0 ? 'late' : 'soon';
  return { buyer, balance, late, broken, promise, nextDue: next ? next.due : null, badge, reminders: rem.length, lastReminder: rem[0]?.date };
}
export const allViews = (d: AppData, today: ISODate) => d.buyers.map(b => viewOf(d, b.id, today));
/** owing buyers, most late first */
export const owingViews = (d: AppData, today: ISODate) => allViews(d, today).filter(v => v.balance > 0).sort((a, b) => (b.late - a.late) || (a.nextDue || '9').localeCompare(b.nextDue || '9'));
export const paidViews = (d: AppData, today: ISODate) => allViews(d, today).filter(v => v.balance === 0);
export const top3Late = (d: AppData, today: ISODate) => allViews(d, today).filter(v => v.late > 0).sort((a, b) => b.late - a.late).slice(0, 3);

export function totals(d: AppData, today: ISODate) {
  let total = 0, late = 0, week = 0, promisesToday = 0, lateBuyers = 0;
  for (const b of d.buyers) {
    total += balanceOf(d, b.id);
    for (const bill of openBills(d, b.id)) { const left = bill.amount - bill.paid; if (bill.due < today) late += left; else if (diffDays(bill.due, today) <= 7) week += left; }
    if (lateDaysOf(d, b.id, today) > 0) lateBuyers++;
    const p = openPromise(d, b.id); if (p && p.promisedDate === today) promisesToday++;
  }
  return { total, late, week, promisesToday, lateBuyers };
}

/** The single most important thing today: broken promises first, then a promise due today, then the oldest late bill. */
export type Urgent =
  | { kind: 'dispute'; id: string; n: number } | { kind: 'broken1'; id: string } | { kind: 'late'; id: string } | { kind: 'today'; id: string } | { kind: 'clear' };
export function urgentItem(d: AppData, today: ISODate): Urgent {
  const owing = owingViews(d, today);
  const two = owing.filter(v => v.broken >= 2).sort((a, b) => b.broken - a.broken || b.late - a.late)[0];
  if (two) return { kind: 'dispute', id: two.buyer.id, n: two.broken };
  const one = owing.filter(v => v.broken === 1 && v.late > 0).sort((a, b) => b.late - a.late)[0];
  if (one) return { kind: 'broken1', id: one.buyer.id };
  const lateOne = owing.filter(v => v.late > 0).sort((a, b) => b.late - a.late)[0];
  if (lateOne) return { kind: 'late', id: lateOne.buyer.id };
  const todayP = owing.find(v => v.promise && v.promise.promisedDate === today);
  if (todayP) return { kind: 'today', id: todayP.buyer.id };
  return { kind: 'clear' };
}

/* ---------------- changing the ledger (all return a NEW AppData so Undo is a snapshot) ---------------- */
const clone = (d: AppData): AppData => structuredClone(d);
const nextId = (d: AppData, p: string) => `${p}${d.seq++}`;

/** An open promise whose date has passed becomes broken (or kept, if the buyer has since paid in full). */
export function settlePromises(d: AppData, today: ISODate): AppData {
  let changed = false; const n = clone(d);
  for (const p of n.promises) if (p.status === 'open' && p.promisedDate < today) { p.status = balanceOf(n, p.buyerId) === 0 ? 'kept' : 'broken'; changed = true; }
  return changed ? n : d;
}
export function addBuyer(d: AppData, name: string, phone: string | undefined, lang: Lang): { data: AppData; id: string } {
  const n = clone(d), id = nextId(n, 'b'); n.buyers.push({ id, name: name.trim(), phone: phone?.trim() || undefined, lang }); return { data: n, id };
}
export function addSale(d: AppData, buyerId: string, amount: number, creditDays: number, today: ISODate): AppData {
  const n = clone(d), b = buyerById(n, buyerId)!, code = b.name.split(/\s+/).map(w => w[0]).join('').slice(0, 3).toUpperCase() || 'B';
  n.bills.push({ id: nextId(n, 'i'), buyerId, no: `${code}-${n.seq}`, date: today, creditDays, due: addDays(today, creditDays), amount, paid: 0 });
  return n;
}
/** Payment is applied to the oldest bill first. */
export function addPayment(d: AppData, buyerId: string, amount: number, today: ISODate): AppData {
  const n = clone(d); let left = amount; const applied: string[] = [];
  for (const bill of openBills(n, buyerId)) { if (left <= 0) break; const take = Math.min(left, bill.amount - bill.paid); n.bills.find(x => x.id === bill.id)!.paid += take; left -= take; applied.push(bill.no); }
  n.payments.push({ id: nextId(n, 'y'), buyerId, date: today, amount, applied, advance: left > 0 ? left : undefined });
  const pr = openPromise(n, buyerId); if (pr && (balanceOf(n, buyerId) === 0 || amount >= pr.amountDue)) pr.status = 'kept';
  return n;
}
export function addPromise(d: AppData, buyerId: string, date: ISODate, quote: string, today: ISODate): AppData {
  const n = clone(d); const old = openPromise(n, buyerId); if (old) old.status = 'replaced';
  const overdue = openBills(n, buyerId).filter(b => b.due < today).reduce((s, b) => s + b.amount - b.paid, 0);
  n.promises.push({ id: nextId(n, 'r'), buyerId, madeOn: today, promisedDate: date, quote, status: 'open', amountDue: overdue || balanceOf(n, buyerId) });
  return n;
}
export function addReminder(d: AppData, buyerId: string, text: string, lang: Lang, today: ISODate): AppData {
  const n = clone(d); n.reminders.push({ id: nextId(n, 'm'), buyerId, date: today, lang, text }); return n;
}

/** Replace the ledger with what was found in an exported file. Settings are kept. */
export function applyImport(d: AppData, res: Extract<ImportResult, { ok: true }>, kind: SourceKind, today: ISODate, lang: Lang): AppData {
  const n = clone(d); n.buyers = []; n.bills = []; n.payments = []; n.reminders = []; n.promises = [];
  res.buyers.forEach((ib, bi) => {
    const id = `b${bi + 1}`; n.buyers.push({ id, name: ib.name, phone: ib.phone, lang });
    ib.bills.forEach((bill, i) => n.bills.push({ id: `i${bi + 1}_${i + 1}`, buyerId: id, no: bill.no || `IMP-${bi + 1}${i + 1}`, date: bill.date, creditDays: Math.max(0, diffDays(bill.due, bill.date)), due: bill.due, amount: Math.round(bill.amount), paid: 0 }));
  });
  n.seq = 1000; n.source = { kind, at: today };
  return settlePromises(n, today);
}

/* ---------------- reminder text, in the buyer's language ---------------- */
export const LANG_NAME: Record<Lang, string> = { gu: 'ગુજરાતી', hi: 'हिन्दी', en: 'English' };
export function reminderText(d: AppData, buyerId: string, today: ISODate): { text: string; lang: Lang } {
  const b = buyerById(d, buyerId)!, lang = b.lang, bal = balanceOf(d, buyerId), late = lateDaysOf(d, buyerId, today), first = openBills(d, buyerId)[0];
  const owner = d.settings.ownerName || '', biz = d.settings.businessName || '', upi = d.settings.upi.trim();
  const amt = inr(bal);
  if (lang === 'gu') {
    const who = owner ? `${biz ? biz + 'માંથી ' : ''}${owner} બોલું છું` : `${biz || 'અમારા તરફથી'}`;
    const when = late > 0 ? `${amt} ${late} દિવસથી બાકી છે.` : `${amt} ${first ? fmtDate(first.due, 'gu', false) : ''}ના રોજ ચૂકવવાના છે.`;
    return { lang, text: `નમસ્તે ${b.name}, ${who}. તમારા ${when} કૃપા કરીને જલદી ચૂકવી દેશો.${upi ? ` UPI થી મોકલો: ${upi}.` : ''} આભાર.` };
  }
  if (lang === 'hi') {
    const who = owner ? `मैं ${owner}${biz ? ', ' + biz + ' से' : ''} बोल रहा हूँ` : `${biz || 'हमारी तरफ़ से'}`;
    const when = late > 0 ? `${amt} ${late} दिन से बाकी हैं।` : `${amt} ${first ? fmtDate(first.due, 'hi', false) : ''} को चुकाने हैं।`;
    return { lang, text: `नमस्ते ${b.name}, ${who}। आपके ${when} कृपया जल्दी भुगतान कर दें।${upi ? ` UPI से भेजें: ${upi}।` : ''} धन्यवाद।` };
  }
  const who = owner ? `this is ${owner}${biz ? ' from ' + biz : ''}` : (biz ? `this is ${biz}` : 'a gentle reminder');
  const when = late > 0 ? `${amt} has been pending for ${late} days.` : `${amt} is due on ${first ? fmtDate(first.due, 'en', false) : 'soon'}.`;
  return { lang, text: `Hello ${b.name}, ${who}. ${when} Kindly pay at your earliest.${upi ? ` Pay by UPI: ${upi}.` : ''} Thank you.` };
}
/** wa.me link: opens the owner's own WhatsApp with the message pre-filled. */
export function waLink(phone: string | undefined, text: string): string {
  const digits = (phone || '').replace(/\D/g, '');
  const num = digits.length === 10 ? '91' + digits : digits.length >= 11 ? digits : '';
  return `https://wa.me/${num}?text=${encodeURIComponent(text)}`;
}
