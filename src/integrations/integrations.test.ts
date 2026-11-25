import { describe, expect, it } from 'vitest';
import { BOOKS_ADAPTERS, detectAdapter, guessMapping } from './books/adapters';
import { parseCsv, toCsv } from './books/csv';
import { SAMPLE_FILES } from './samples';
import { SCRIPTED_REPLIES, whatsappUrl } from './reminders/channels';
import { parse } from '../voice/parser';

describe('csv', () => {
  it('handles quoted commas and round-trips', () => {
    const rows = parseCsv('a,b\r\n"60,000.00 Dr","x ""y"""\r\n');
    expect(rows).toEqual([['a', 'b'], ['60,000.00 Dr', 'x "y"']]);
    expect(parseCsv(toCsv(rows))).toEqual(rows);
  });
});

describe('Tally adapter', () => {
  const out = BOOKS_ADAPTERS.tally.importBills(SAMPLE_FILES.tally);
  it('reads the bills receivable sample', () => {
    expect(out.ok).toBe(true);
    if (!out.ok) return;
    const k = out.result.bills.find(b => b.buyerName === 'Krishna Auto Parts')!;
    expect(k).toMatchObject({ billNo: 'TI/2026/0412', amount: 60000, date: '2026-10-17', dueDate: '2026-11-16', creditDays: 30 });
    const s = out.result.bills.find(b => b.buyerName === 'Shree Packaging')!;
    expect(s).toMatchObject({ amount: 42000, dueDate: '2026-11-29' });
    expect(out.result.source).toBe('tally');
  });
  it('detects its own format and asks for mapping otherwise', () => {
    expect(detectAdapter(SAMPLE_FILES.tally.text)).toBe('tally');
    const wrong = BOOKS_ADAPTERS.tally.importBills(SAMPLE_FILES.csv);
    expect(wrong.ok).toBe(false);
    if (!wrong.ok) expect(wrong.reason).toBe('needs-mapping');
  });
  it('exports payments as Tally receipt vouchers', () => {
    const f = BOOKS_ADAPTERS.tally.exportPayments([{ paymentId: 'pay-101', date: '2026-11-25', buyerName: 'Shree Packaging', amount: 42000, billNos: ['TI/2026/0431'] }], '2026-11-25');
    expect(f.filename).toBe('duenote-payments-tally-2026-11-25.csv');
    expect(parseCsv(f.content)).toEqual([
      ['Date', 'Voucher Type', 'Party Ledger', 'Amount', 'Against Ref', 'Narration'],
      ['25-11-2026', 'Receipt', 'Shree Packaging', '42000.00', 'TI/2026/0431', 'Recorded by DueNote (pay-101)'],
    ]);
  });
});

describe('Vyapar and Khatabook adapters use their own column names', () => {
  it('Vyapar: balance due, skips paid invoices', () => {
    const out = BOOKS_ADAPTERS.vyapar.importBills(SAMPLE_FILES.vyapar);
    if (!out.ok) throw new Error('expected ok');
    expect(out.result.bills.map(b => [b.buyerName, b.amount, b.dueDate])).toEqual([['Patel Brothers', 18500, '2026-12-05'], ['Desai Hardware', 20000, '2026-12-12']]);
    expect(out.result.skipped).toEqual([{ row: 4, reason: 'Nothing pending (already paid)' }]);
    expect(out.result.bills[0].phone).toBe('9824012345');
  });
  it('Khatabook: "You Got" reduces the oldest "You Gave"', () => {
    const out = BOOKS_ADAPTERS.khatabook.importBills(SAMPLE_FILES.khatabook);
    if (!out.ok) throw new Error('expected ok');
    expect(out.result.bills.map(b => [b.buyerName, b.amount])).toEqual([['Joshi Electricals', 10000], ['Rathod Stores', 9800]]);
    expect(out.result.bills.every(b => b.billNo.startsWith('KB-'))).toBe(true);
  });
});

describe('unknown format → column mapping', () => {
  it('guesses columns from headers', () => {
    const out = BOOKS_ADAPTERS.csv.importBills(SAMPLE_FILES.csv);
    expect(out.ok).toBe(false);
    if (out.ok || out.reason !== 'needs-mapping') return;
    expect(out.guess).toMatchObject({ billNo: 'Bill#', buyerName: 'Customer', date: 'Bill Dt', amount: 'Amt Outstanding', creditDays: 'Cr Days' });
  });
  it('imports with the confirmed mapping', () => {
    const headers = parseCsv(SAMPLE_FILES.csv.text)[0];
    const mapping = { buyerName: 'Customer', amount: 'Amt Outstanding', billNo: 'Bill#', date: 'Bill Dt', creditDays: 'Cr Days' };
    expect(guessMapping(headers).buyerName).toBe('Customer');
    const out = BOOKS_ADAPTERS.csv.importBills(SAMPLE_FILES.csv, { mapping });
    if (!out.ok) throw new Error('expected ok');
    expect(out.result.bills[0]).toMatchObject({ billNo: 'B-778', buyerName: 'Sanghvi Exports', amount: 36400, date: '2026-11-02', creditDays: 45, dueDate: '2026-12-17' });
  });
});

describe('reminder channels', () => {
  it('builds a wa.me link with the message prefilled', () => {
    expect(whatsappUrl({ phone: '+91 98250 11111', text: 'Namaste ji, ₹60,000' })).toBe('https://wa.me/919825011111?text=Namaste%20ji%2C%20%E2%82%B960%2C000');
  });
  it('every scripted call reply parses as a promise for Friday 27 Nov', () => {
    for (const reply of Object.values(SCRIPTED_REPLIES)) {
      const r = parse({ text: reply }, { buyers: [], today: '2026-11-25', fallbackLang: 'hi' });
      expect(r.intent, reply).toBe('promise');
      expect(r.fields.promiseDate, reply).toBe('2026-11-27');
    }
  });
});
