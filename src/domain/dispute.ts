import { diffDays } from './dates';
import {
  billBalance, billsOf, buyerBalance, daysOverdue, oldestFirst, paidOnBill, paymentsOf, promiseStatus, promisesOf, remindersOf,
} from './rules';
import type { AppData, Business, Buyer, ISODate, PromiseStatus, Reminder } from './types';

export interface DisputeFile {
  generatedOn: ISODate;
  supplier: Business;
  buyer: Buyer;
  totalDue: number;
  daysOverdue: number;
  bills: { billNo: string; date: ISODate; dueDate: ISODate; creditDays: number; amount: number; paid: number; balance: number; daysLate: number; source: string }[];
  payments: { date: ISODate; amount: number; appliedTo: string }[];
  reminders: Pick<Reminder, 'date' | 'channel' | 'lang' | 'text' | 'reply' | 'simulated'>[];
  promises: { madeOn: ISODate; promisedDate: ISODate; amountDue: number; quote: string; status: PromiseStatus }[];
}

/** Everything the one-page dispute file shows, gathered from the ledger. */
export function buildDisputeFile(data: AppData, buyerId: string): DisputeFile {
  const buyer = data.buyers.find(b => b.id === buyerId);
  if (!buyer) throw new Error(`Unknown buyer ${buyerId}`);
  const t = data.today;
  const billNo = (id: string) => data.bills.find(b => b.id === id)?.billNo ?? id;
  return {
    generatedOn: t,
    supplier: data.business,
    buyer,
    totalDue: buyerBalance(data, buyerId),
    daysOverdue: daysOverdue(data, buyerId, t),
    bills: oldestFirst(billsOf(data, buyerId)).map(b => {
      const balance = billBalance(b, data.payments);
      return {
        billNo: b.billNo, date: b.date, dueDate: b.dueDate, creditDays: b.creditDays, amount: b.amount,
        paid: paidOnBill(b, data.payments), balance, daysLate: balance > 0 && b.dueDate < t ? diffDays(t, b.dueDate) : 0, source: b.source,
      };
    }),
    payments: paymentsOf(data, buyerId).sort((a, b) => a.date.localeCompare(b.date))
      .map(p => ({ date: p.date, amount: p.amount, appliedTo: p.allocations.map(a => billNo(a.billId)).join(', ') || '—' })),
    reminders: remindersOf(data, buyerId).sort((a, b) => a.date.localeCompare(b.date))
      .map(r => ({ date: r.date, channel: r.channel, lang: r.lang, text: r.text, reply: r.reply, simulated: r.simulated })),
    promises: promisesOf(data, buyerId).sort((a, b) => a.promisedDate.localeCompare(b.promisedDate))
      .map(p => ({ madeOn: p.madeOn, promisedDate: p.promisedDate, amountDue: p.amountDue, quote: p.quote, status: promiseStatus(p, data.payments, t) })),
  };
}
