/**
 * Pure business rules. No I/O, no UI. Everything takes the data it needs and returns a value.
 */
import { addDays, diffDays } from './dates';
import type {
  AppData, Allocation, Bill, BillStatus, Buyer, BuyerStatus, ISODate, Payment, PaymentPromise, PromiseStatus, TimelineEvent,
} from './types';

type Ledger = Pick<AppData, 'bills' | 'payments' | 'promises' | 'reminders'>;

/* ---------------- bills ---------------- */

export function dueDate(billDate: ISODate, creditDays: number): ISODate {
  return addDays(billDate, Math.max(0, Math.round(creditDays)));
}

export function paidOnBill(bill: Bill, payments: Payment[]): number {
  let s = 0;
  for (const p of payments) for (const a of p.allocations) if (a.billId === bill.id) s += a.amount;
  return s;
}

export function billBalance(bill: Bill, payments: Payment[]): number {
  return Math.max(0, bill.amount - paidOnBill(bill, payments));
}

export function billStatus(bill: Bill, payments: Payment[], today: ISODate): BillStatus {
  if (billBalance(bill, payments) <= 0) return 'paid';
  return bill.dueDate < today ? 'overdue' : 'due';
}

/** Bills in the order payments are applied: oldest due date first, then bill date, then bill number. */
export function oldestFirst(bills: Bill[]): Bill[] {
  return [...bills].sort((a, b) => a.dueDate.localeCompare(b.dueDate) || a.date.localeCompare(b.date) || a.billNo.localeCompare(b.billNo));
}

/**
 * Oldest-bill-first allocation. Returns how much goes to each open bill and what is left over.
 * `openBills` are (bill, current balance) pairs.
 */
export function allocatePayment(amount: number, openBills: { bill: Bill; balance: number }[]): { allocations: Allocation[]; unapplied: number } {
  let left = Math.max(0, amount);
  const allocations: Allocation[] = [];
  const ordered = oldestFirst(openBills.map(o => o.bill)).map(b => openBills.find(o => o.bill.id === b.id)!);
  for (const { bill, balance } of ordered) {
    if (left <= 0) break;
    if (balance <= 0) continue;
    const a = Math.min(left, balance);
    allocations.push({ billId: bill.id, amount: a });
    left -= a;
  }
  return { allocations, unapplied: left };
}

/* ---------------- buyers ---------------- */

export const billsOf = (data: Ledger, buyerId: string) => data.bills.filter(b => b.buyerId === buyerId);
export const paymentsOf = (data: Ledger, buyerId: string) => data.payments.filter(p => p.buyerId === buyerId);
export const promisesOf = (data: Ledger, buyerId: string) => data.promises.filter(p => p.buyerId === buyerId);
export const remindersOf = (data: Ledger, buyerId: string) => data.reminders.filter(r => r.buyerId === buyerId);

export function openBillsOf(data: Ledger, buyerId: string): { bill: Bill; balance: number }[] {
  return billsOf(data, buyerId).map(bill => ({ bill, balance: billBalance(bill, data.payments) })).filter(o => o.balance > 0);
}

export function buyerBalance(data: Ledger, buyerId: string): number {
  return billsOf(data, buyerId).reduce((s, b) => s + billBalance(b, data.payments), 0);
}

export function overdueAmount(data: Ledger, buyerId: string, today: ISODate): number {
  return openBillsOf(data, buyerId).filter(o => o.bill.dueDate < today).reduce((s, o) => s + o.balance, 0);
}

/** Days the oldest unpaid bill is past due; 0 if nothing is overdue. */
export function daysOverdue(data: Ledger, buyerId: string, today: ISODate): number {
  const late = openBillsOf(data, buyerId).filter(o => o.bill.dueDate < today);
  return late.length ? Math.max(...late.map(o => diffDays(today, o.bill.dueDate))) : 0;
}

/** Earliest due date among unpaid bills. */
export function nextDueDate(data: Ledger, buyerId: string): ISODate | null {
  const open = oldestFirst(openBillsOf(data, buyerId).map(o => o.bill));
  return open.length ? open[0].dueDate : null;
}

/** Typical bill size for this buyer (average of past bills), for the "10× usual" check. */
export function usualBillAmount(data: Ledger, buyerId: string): number | null {
  const bills = billsOf(data, buyerId);
  return bills.length ? bills.reduce((s, b) => s + b.amount, 0) / bills.length : null;
}

/* ---------------- promises ---------------- */

/** Paid between the promise being made and the promised date (inclusive). */
export function paidTowardsPromise(promise: PaymentPromise, payments: Payment[]): number {
  return payments
    .filter(p => p.buyerId === promise.buyerId && p.date >= promise.madeOn && p.date <= promise.promisedDate)
    .reduce((s, p) => s + p.amount, 0);
}

/** Broken-promise check: a promise is broken once its date has passed without the promised money arriving. */
export function promiseStatus(promise: PaymentPromise, payments: Payment[], today: ISODate): PromiseStatus {
  if (paidTowardsPromise(promise, payments) >= promise.amountDue) return 'kept';
  return today > promise.promisedDate ? 'broken' : 'open';
}

export function brokenPromiseCount(data: Ledger, buyerId: string, today: ISODate): number {
  return promisesOf(data, buyerId).filter(p => promiseStatus(p, data.payments, today) === 'broken').length;
}

export function openPromise(data: Ledger, buyerId: string, today: ISODate): PaymentPromise | null {
  const open = promisesOf(data, buyerId).filter(p => promiseStatus(p, data.payments, today) === 'open')
    .sort((a, b) => a.promisedDate.localeCompare(b.promisedDate));
  return open[0] ?? null;
}

export const DISPUTE_THRESHOLD = 2;

export function isDisputeReady(data: Ledger, buyerId: string, today: ISODate): boolean {
  return buyerBalance(data, buyerId) > 0 && brokenPromiseCount(data, buyerId, today) >= DISPUTE_THRESHOLD;
}

/**
 * One status per buyer, most urgent first:
 * Dispute ready > Promised (an open promise is the actionable state) > Promise broken > Overdue > Due > Paid > No bills.
 */
export function buyerStatus(data: Ledger, buyerId: string, today: ISODate): BuyerStatus {
  const bills = billsOf(data, buyerId);
  if (!bills.length) return 'no-bills';
  const bal = buyerBalance(data, buyerId);
  if (bal <= 0) return 'paid';
  if (isDisputeReady(data, buyerId, today)) return 'dispute-ready';
  if (openPromise(data, buyerId, today)) return 'promised';
  if (brokenPromiseCount(data, buyerId, today) > 0) return 'promise-broken';
  if (daysOverdue(data, buyerId, today) > 0) return 'overdue';
  return 'due';
}

export interface BuyerSummary {
  buyer: Buyer;
  balance: number;
  overdue: number;
  daysOverdue: number;
  nextDue: ISODate | null;
  status: BuyerStatus;
  brokenPromises: number;
  openPromise: PaymentPromise | null;
}

export function summarize(data: AppData, buyer: Buyer): BuyerSummary {
  const t = data.today;
  return {
    buyer,
    balance: buyerBalance(data, buyer.id),
    overdue: overdueAmount(data, buyer.id, t),
    daysOverdue: daysOverdue(data, buyer.id, t),
    nextDue: nextDueDate(data, buyer.id),
    status: buyerStatus(data, buyer.id, t),
    brokenPromises: brokenPromiseCount(data, buyer.id, t),
    openPromise: openPromise(data, buyer.id, t),
  };
}

const STATUS_RANK: Record<BuyerStatus, number> = { 'dispute-ready': 0, 'promise-broken': 1, overdue: 2, promised: 3, due: 4, paid: 5, 'no-bills': 6 };

/** Home list order: most urgent first, then most days late, then biggest balance. */
export function sortForHome(list: BuyerSummary[]): BuyerSummary[] {
  return [...list].sort((a, b) =>
    (b.daysOverdue - a.daysOverdue) || (STATUS_RANK[a.status] - STATUS_RANK[b.status]) ||
    ((a.nextDue ?? '9999') .localeCompare(b.nextDue ?? '9999')) || (b.balance - a.balance) || a.buyer.name.localeCompare(b.buyer.name));
}

/** "Whose money is pending today?": buyers who owe, most overdue first, then soonest due. */
export function pendingByUrgency(data: AppData): BuyerSummary[] {
  return data.buyers.map(b => summarize(data, b)).filter(s => s.balance > 0)
    .sort((a, b) => (b.daysOverdue - a.daysOverdue) || (a.nextDue ?? '').localeCompare(b.nextDue ?? '') || (b.balance - a.balance));
}

/** Hero mini stats: late amount, amount falling due in the next 7 days, promises due today. */
export function homeStats(data: AppData): { late: number; thisWeek: number; promisesToday: number } {
  const today = data.today, end = addDays(today, 7);
  let late = 0, thisWeek = 0, promisesToday = 0;
  for (const b of data.buyers) {
    for (const o of openBillsOf(data, b.id)) { if (o.bill.dueDate < today) late += o.balance; else if (o.bill.dueDate <= end) thisWeek += o.balance; }
    const p = openPromise(data, b.id, today); if (p && p.promisedDate === today) promisesToday++;
  }
  return { late, thisWeek, promisesToday };
}

export function totals(data: AppData): { due: number; overdue: number; lateBuyers: number } {
  let due = 0, overdue = 0, lateBuyers = 0;
  for (const b of data.buyers) {
    due += buyerBalance(data, b.id);
    const o = overdueAmount(data, b.id, data.today);
    overdue += o; if (o > 0) lateBuyers++;
  }
  return { due, overdue, lateBuyers };
}

/* ---------------- timeline ---------------- */

export function timeline(data: AppData, buyerId: string): TimelineEvent[] {
  const ev: TimelineEvent[] = [];
  for (const b of billsOf(data, buyerId)) ev.push({ date: b.date, kind: 'bill', refId: b.id, amount: b.amount, detail: b.billNo, order: 1 });
  for (const p of paymentsOf(data, buyerId)) ev.push({ date: p.date, kind: 'payment', refId: p.id, amount: p.amount, order: 4 });
  for (const r of remindersOf(data, buyerId)) ev.push({ date: r.date, kind: 'reminder', refId: r.id, detail: r.channel, order: 2 });
  for (const p of promisesOf(data, buyerId)) {
    ev.push({ date: p.madeOn, kind: 'promise', refId: p.id, detail: p.quote, order: 3 });
    const st = promiseStatus(p, data.payments, data.today);
    if (st === 'broken') ev.push({ date: addDays(p.promisedDate, 1), kind: 'promise-broken', refId: p.id, order: 0 });
    if (st === 'kept') ev.push({ date: p.promisedDate <= data.today ? p.promisedDate : data.today, kind: 'promise-kept', refId: p.id, order: 5 });
  }
  return ev.sort((a, b) => b.date.localeCompare(a.date) || b.order - a.order);
}
