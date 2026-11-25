import { describe, expect, it } from 'vitest';
import { addDays, diffDays, nextWeekday, parseLooseDate } from './dates';
import { formatINR, groupIndian, parseMoney } from './money';
import {
  allocatePayment, billBalance, brokenPromiseCount, homeStats, nextDueDate, totals, buyerBalance, buyerStatus, daysOverdue, dueDate, isDisputeReady, pendingByUrgency, promiseStatus, usualBillAmount,
} from './rules';
import { buildDisputeFile } from './dispute';
import { seedData } from '../data/seed';
import type { AppData, Bill, Payment, PaymentPromise } from './types';

const bill = (id: string, due: string, amount: number, buyerId = 'b'): Bill => ({
  id, buyerId, billNo: id, date: addDays(due, -30), creditDays: 30, dueDate: due, amount, source: 'manual', createdOn: '2026-10-01',
});

describe('hero stats', () => {
  it('late amount, due this week, promises today', () => {
    const d = seedData();
    const s = homeStats(d);
    expect(s).toEqual({ late: 180000, thisWeek: 45000, promisesToday: 1 }); // the hero numbers
    const next = { ...d, bills: [...d.bills, bill('soon', addDays(d.today, 5), 12000, 'b-gupta'), bill('far', addDays(d.today, 20), 9000, 'b-gupta')] };
    expect(homeStats(next).thisWeek).toBe(57000);
  });
});

describe('dates and money', () => {
  it('due date = bill date + credit days', () => {
    expect(dueDate('2026-11-25', 30)).toBe('2026-12-25');
    expect(dueDate('2026-10-02', 30)).toBe('2026-11-01');
  });
  it('date helpers', () => {
    expect(diffDays('2026-11-25', '2026-11-01')).toBe(24);
    expect(nextWeekday('2026-11-25', 5)).toBe('2026-11-27');
    expect(nextWeekday('2026-11-27', 5)).toBe('2026-12-04');
  });
  it('parses book-export dates day-first', () => {
    expect(parseLooseDate('17-Oct-2026')).toBe('2026-10-17');
    expect(parseLooseDate('05/11/2026')).toBe('2026-11-05');
    expect(parseLooseDate('08-11-26')).toBe('2026-11-08');
    expect(parseLooseDate('2026-11-29')).toBe('2026-11-29');
    expect(parseLooseDate('31/02/2026')).toBeNull();
  });
  it('Indian number format', () => {
    expect(formatINR(485000)).toBe('₹4,85,000');
    expect(formatINR(40000)).toBe('₹40,000');
    expect(formatINR(999)).toBe('₹999');
    expect(groupIndian(12345678)).toBe('1,23,45,678');
    expect(parseMoney('60,000.00 Dr')).toBe(60000);
    expect(parseMoney('₹ 42,000')).toBe(42000);
    expect(parseMoney('Rs. 9800')).toBe(9800);
  });
});

describe('oldest-bill-first allocation', () => {
  const a = bill('A', '2026-11-01', 30000), b = bill('B', '2026-10-15', 20000), c = bill('C', '2026-12-01', 50000);
  it('pays the oldest due bill first and spills over', () => {
    const r = allocatePayment(35000, [{ bill: a, balance: 30000 }, { bill: b, balance: 20000 }, { bill: c, balance: 50000 }]);
    expect(r.allocations).toEqual([{ billId: 'B', amount: 20000 }, { billId: 'A', amount: 15000 }]);
    expect(r.unapplied).toBe(0);
  });
  it('keeps any excess as unapplied', () => {
    const r = allocatePayment(60000, [{ bill: b, balance: 20000 }]);
    expect(r.allocations).toEqual([{ billId: 'B', amount: 20000 }]);
    expect(r.unapplied).toBe(40000);
  });
  it('bill balance uses allocations', () => {
    const pay: Payment = { id: 'p', buyerId: 'b', date: '2026-11-20', amount: 10000, allocations: [{ billId: 'A', amount: 10000 }], unapplied: 0, source: 'voice' };
    expect(billBalance(a, [pay])).toBe(20000);
  });
});

describe('promises', () => {
  const pr: PaymentPromise = { id: 'pr', buyerId: 'b', madeOn: '2026-11-18', promisedDate: '2026-11-25', amountDue: 85000, quote: 'x', followUpDate: '2026-11-26', via: 'voice' };
  it('open until the promised date has passed', () => {
    expect(promiseStatus(pr, [], '2026-11-25')).toBe('open');
    expect(promiseStatus(pr, [], '2026-11-26')).toBe('broken');
  });
  it('kept when the promised amount arrives by the date', () => {
    const pay: Payment = { id: 'p', buyerId: 'b', date: '2026-11-24', amount: 85000, allocations: [], unapplied: 0, source: 'voice' };
    expect(promiseStatus(pr, [pay], '2026-11-30')).toBe('kept');
  });
  it('a part payment does not keep the promise', () => {
    const pay: Payment = { id: 'p', buyerId: 'b', date: '2026-11-24', amount: 20000, allocations: [], unapplied: 0, source: 'voice' };
    expect(promiseStatus(pr, [pay], '2026-11-26')).toBe('broken');
  });
});

describe('seed data matches the demo script (Wed 25 Nov 2026)', () => {
  const d: AppData = seedData();
  const id = (name: string) => d.buyers.find(b => b.name === name)!.id;
  it('Patel Industries: ₹85,000, 24 days overdue, one promise broken, second due today', () => {
    const p = id('Patel Industries');
    expect(d.today).toBe('2026-11-25');
    expect(buyerBalance(d, p)).toBe(85000);
    expect(daysOverdue(d, p, d.today)).toBe(24);
    expect(buyerStatus(d, p, d.today)).toBe('promised');
    expect(isDisputeReady(d, p, d.today)).toBe(false);
  });
  it('after +1 day the second promise breaks → Dispute ready', () => {
    const p = id('Patel Industries');
    const t = addDays(d.today, 1);
    expect(buyerStatus(d, p, t)).toBe('dispute-ready');
    expect(isDisputeReady(d, p, t)).toBe(true);
  });
  it('Gupta Traders ₹60,000 25 days late with 2 broken promises; Shree ₹35,000 10 days late; Krishna ₹45,000 due in 4 days', () => {
    const g = id('Gupta Traders'), s = id('Shree Packaging'), k = id('Krishna Auto Parts');
    expect([buyerBalance(d, g), daysOverdue(d, g, d.today), brokenPromiseCount(d, g, d.today)]).toEqual([60000, 25, 2]);
    expect([buyerBalance(d, s), daysOverdue(d, s, d.today)]).toEqual([35000, 10]);
    expect([buyerBalance(d, k), daysOverdue(d, k, d.today), diffDays(nextDueDate(d, k)!, d.today)]).toEqual([45000, 0, 4]);
    expect(buyerStatus(d, g, d.today)).toBe('dispute-ready');
    expect(brokenPromiseCount(d, id('Patel Industries'), d.today)).toBe(1);
  });
  it('Mehta Polymers and Shah Plastics are paid', () => {
    expect(buyerStatus(d, id('Mehta Polymers'), d.today)).toBe('paid');
    expect(buyerStatus(d, id('Shah Plastics'), d.today)).toBe('paid');
    expect(usualBillAmount(d, id('Mehta Polymers'))).toBe(30000);
  });
  it('hero numbers: total ₹2,25,000, late ₹1,80,000, 3 buyers late', () => {
    expect(totals(d)).toEqual({ due: 225000, overdue: 180000, lateBuyers: 3 });
    expect(d.buyers).toHaveLength(6);
  });
  it('pending list puts the most overdue first', () => {
    expect(pendingByUrgency(d).map(s => s.buyer.name)).toEqual(['Gupta Traders', 'Patel Industries', 'Shree Packaging', 'Krishna Auto Parts']);
  });
  it('dispute file collects bills, promises with quotes and the total', () => {
    const f = buildDisputeFile({ ...d, today: addDays(d.today, 1) }, id('Patel Industries'));
    expect(f.totalDue).toBe(85000);
    expect(f.daysOverdue).toBe(25);
    expect(f.promises.map(p => p.status)).toEqual(['broken', 'broken']);
    expect(f.promises.every(p => p.quote.length > 0)).toBe(true);
    expect(f.bills[0].billNo).toBe('PI/2026/118');
  });
});
