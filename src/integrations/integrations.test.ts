/// <reference types="node" />
import { readFileSync } from 'node:fs';
import * as XLSX from 'xlsx';
import { describe, expect, it } from 'vitest';
import { BOOKS_ADAPTERS } from './books/adapters';
import { parseCsv, toCsv } from './books/csv';
import { parseImportFile, parseImportRows, readDate, readMoney, type ParsedImport } from './books/fileImport';
import { whatsappUrl } from './reminders/channels';
import { formatIndianMobile, normaliseIndianMobile } from '../domain/phone';
import { parse } from '../voice/parser';

const TODAY = '2026-11-25';
const sample = (name: string) => readFileSync(new URL(`../../samples/${name}`, import.meta.url));
const ok = async (p: ReturnType<typeof parseImportFile>): Promise<ParsedImport> => { const out = await p; if (!out.ok) throw new Error(out.error); return out.result; };

describe('csv writer', () => {
  it('handles quoted commas and round-trips', () => {
    const rows = parseCsv('a,b\r\n"60,000.00 Dr","x ""y"""\r\n');
    expect(rows).toEqual([['a', 'b'], ['60,000.00 Dr', 'x "y"']]);
    expect(parseCsv(toCsv(rows))).toEqual(rows);
  });
});

describe('payments export for Tally (a file the owner imports by hand)', () => {
  it('writes receipt vouchers', () => {
    const f = BOOKS_ADAPTERS.tally.exportPayments([{ paymentId: 'pay-101', date: '2026-11-25', buyerName: 'Shree Packaging', amount: 42000, billNos: ['TI/2026/0431'] }], '2026-11-25');
    expect(f.filename).toBe('duenote-payments-tally-2026-11-25.csv');
    expect(parseCsv(f.content)).toEqual([
      ['Date', 'Voucher Type', 'Party Ledger', 'Amount', 'Against Ref', 'Narration'],
      ['25-11-2026', 'Receipt', 'Shree Packaging', '42000.00', 'TI/2026/0431', 'Recorded by DueNote (pay-101)'],
    ]);
  });
});

describe('Indian mobile numbers', () => {
  it('accepts 10 digits, +91, 91 and 0 prefixes', () => {
    for (const raw of ['9825011111', '98250 11111', '+91 98250 11111', '+91-9825011111', '919825011111', '09825011111']) expect(normaliseIndianMobile(raw), raw).toBe('919825011111');
  });
  it('rejects anything else', () => {
    for (const raw of ['', '12345', '5825011111', '98250111112', '+1 202 555 0100', 'abc']) expect(normaliseIndianMobile(raw), raw).toBeNull();
  });
  it('formats for display', () => expect(formatIndianMobile('919825011111')).toBe('+91 98250 11111'));
});

describe('WhatsApp link', () => {
  const text = 'Namaste ji, ₹60,000';
  it('uses the buyer number when it is a valid Indian mobile', () => {
    expect(whatsappUrl({ phone: '+91 98250 11111', text })).toBe('https://wa.me/919825011111?text=Namaste%20ji%2C%20%E2%82%B960%2C000');
    expect(whatsappUrl({ phone: '9825011111', text })).toBe('https://wa.me/919825011111?text=Namaste%20ji%2C%20%E2%82%B960%2C000');
  });
  it('lets the owner pick the contact when there is no (valid) number', () => {
    expect(whatsappUrl({ text })).toBe('https://wa.me/?text=Namaste%20ji%2C%20%E2%82%B960%2C000');
    expect(whatsappUrl({ phone: '12345', text })).toMatch(/^https:\/\/wa\.me\/\?text=/);
  });
});

describe('cell readers', () => {
  it('money: Indian grouping, Dr / Cr, brackets, currency', () => {
    expect(readMoney('1,25,000')).toEqual({ kind: 'ok', value: 125000 });
    expect(readMoney('₹ 1,25,000.50')).toEqual({ kind: 'ok', value: 125000.5 });
    expect(readMoney('60,000.00 Dr')).toEqual({ kind: 'ok', value: 60000 });
    expect(readMoney('8,000.00 Cr')).toEqual({ kind: 'cr', value: 8000 });
    expect(readMoney('(1,200)')).toEqual({ kind: 'ok', value: -1200 });
    expect(readMoney('-500')).toEqual({ kind: 'ok', value: -500 });
    expect(readMoney(42000)).toEqual({ kind: 'ok', value: 42000 });
    expect(readMoney('')).toEqual({ kind: 'blank' });
    expect(readMoney('abc')).toEqual({ kind: 'bad' });
  });
  it('dates: ISO, DD/MM/YYYY (day first), 17-Oct-2026, Excel serials', () => {
    expect(readDate('2026-11-05')).toBe('2026-11-05');
    expect(readDate('05/11/2026')).toBe('2026-11-05');
    expect(readDate('5-11-2026')).toBe('2026-11-05');
    expect(readDate('17-Oct-2026')).toBe('2026-10-17');
    expect(readDate(46342)).toBe('2026-11-16');
    expect(readDate('46342')).toBe('2026-11-16');
    expect(readDate('')).toBeUndefined();
    expect(readDate('next week')).toBeNull();
  });
});

describe('samples/duenote-sample.csv', async () => {
  const p = await ok(parseImportFile(sample('duenote-sample.csv').toString('utf-8'), 'duenote-sample.csv', TODAY));
  it('preview: 8 buyers, 10 bills, ₹4,85,000; the Total row is skipped', () => {
    expect([p.buyers, p.bills, p.total]).toEqual([8, 10, 485000]);
    expect(p.skipped).toEqual([{ row: 12, reason: 'Total row' }]);
    expect(p.warnings).toEqual([]);
    expect(p.source).toBe('csv');
  });
  it('reads Indian amounts, both date styles, phones with +91 / 91 and the language column', () => {
    const sharma = p.rows.find(r => r.buyerName === 'Sharma Hardware')!;
    expect(sharma).toMatchObject({ amount: 62500, dueDate: '2026-11-20', billDate: '2026-10-21', billNo: 'SH/2026/44', phone: '919879022222', lang: 'hi' });
    expect(p.rows.find(r => r.buyerName === 'Pinto Enterprises')).toMatchObject({ amount: 125000, phone: '919898033333', lang: 'en' });
    expect(p.rows.find(r => r.buyerName === 'Joshi Electricals')!.phone).toBeUndefined();
    expect(p.rows.filter(r => r.buyerName === 'Bhavani Textiles').map(r => r.billNo)).toEqual(['BT/101', 'BT/118']);
  });
});

describe('samples/tally-outstanding-sample.xlsx (TallyPrime receivables layout)', async () => {
  const buf = sample('tally-outstanding-sample.xlsx');
  const p = await ok(parseImportFile(new Uint8Array(buf), 'tally-outstanding-sample.xlsx', TODAY));
  it('finds the header under the title rows and maps Tally column names', () => {
    expect(p.headerRow).toBe(5);
    expect(p.columns).toMatchObject({ buyer_name: "Party's Name", amount_due: 'Pending Amount', due_date: 'Due on', bill_no: 'Ref. No.', bill_date: 'Date' });
    expect(p.source).toBe('excel');
  });
  it('preview: 6 buyers, 7 bills, ₹3,76,750; Cr row and Grand Total skipped', () => {
    expect([p.buyers, p.bills, p.total]).toEqual([6, 7, 376750]);
    expect(p.skipped.map(s => s.reason)).toEqual(['Mehta Polymers: credit balance (Cr) — the buyer is not in debt', 'Total row']);
  });
  it('converts Excel date serials and "1,25,000.00 Dr"', () => {
    expect(p.rows[0]).toMatchObject({ buyerName: 'Krishna Auto Parts', billNo: 'TI/2026/0412', amount: 60000, billDate: '2026-10-17', dueDate: '2026-11-16' });
    expect(p.rows.find(r => r.buyerName === 'Navkar Polymers')).toMatchObject({ amount: 125000, dueDate: '2026-12-08' });
  });
});

describe('header aliases and odd rows', () => {
  const run = (rows: unknown[][]) => parseImportRows(rows, { fileName: 't.csv', source: 'csv', today: TODAY });
  it('accepts common header names, case-insensitive', () => {
    const out = run([['PARTY NAME', 'Balance', 'Due Date', 'Mobile', 'Bill No'], ['Om Traders', '1,000', '01/12/2026', '9825012345', 'B1']]);
    if (!out.ok) throw new Error(out.error);
    expect(out.result.rows[0]).toMatchObject({ buyerName: 'Om Traders', amount: 1000, dueDate: '2026-12-01', phone: '919825012345', billNo: 'B1' });
    for (const [n, a] of [['Customer', 'Outstanding'], ['Name', 'Amount'], ["Party's Name", 'Pending Amount']]) {
      const r = run([[n, a], ['X Co', '10']]);
      expect(r.ok, `${n} / ${a}`).toBe(true);
    }
  });
  it('prefers "Pending Amount" over a plain "Amount" column', () => {
    const out = run([['Party Name', 'Amount', 'Pending Amount'], ['A', '5,000', '2,000']]);
    if (!out.ok) throw new Error(out.error);
    expect(out.result.rows[0].amount).toBe(2000);
  });
  it('skips negative, Cr, zero, nameless, blank and total rows with reasons; flags a bad phone', () => {
    const out = run([
      ['buyer_name', 'amount_due', 'phone'],
      ['A', '-100', ''], ['B', '500 Cr', ''], ['C', '0', ''], ['', '100', ''], ['', '', ''], ['Grand Total', '600', ''], ['D', '700', '12345'],
    ]);
    if (!out.ok) throw new Error(out.error);
    expect(out.result.rows.map(r => [r.buyerName, r.amount, r.phone])).toEqual([['D', 700, undefined]]);
    expect(out.result.skipped.map(s => s.row)).toEqual([2, 3, 4, 5, 7]);
    expect(out.result.warnings[0].reason).toContain('not a valid Indian mobile');
  });
  it('explains a file without the required columns', () => {
    const out = run([['foo', 'bar'], ['1', '2']]);
    expect(out.ok).toBe(false);
    if (!out.ok) expect(out.error).toContain('buyer_name');
  });
  it('reads an .xlsx made in memory (round trip through SheetJS)', async () => {
    const ws = XLSX.utils.aoa_to_sheet([['Customer', 'Outstanding', 'Due on'], ['Rathod Stores', 9800, 46349]]);
    const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'S');
    const data = XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;
    const p = await ok(parseImportFile(data, 'x.xlsx', TODAY));
    expect(p.rows[0]).toMatchObject({ buyerName: 'Rathod Stores', amount: 9800, dueDate: '2026-11-23' });
  });
});

describe('buyer replies parse as promises', () => {
  it('Hindi, Gujarati and English replies → Friday 27 Nov', () => {
    for (const [reply, lang] of [['Friday tak payment kar denge.', 'hi'], ['Shukravare payment kari daish.', 'gu'], ['We will pay by Friday.', 'en'], ['शुक्रवार तक पेमेंट कर देंगे।', 'hi'], ['શુક્રવારે પેમેન્ટ કરી દઈશ.', 'gu']] as const) {
      const r = parse({ text: reply }, { buyers: [], today: TODAY, expect: 'date', fallbackLang: lang });
      expect(r.fields.promiseDate, reply).toBe('2026-11-27');
    }
  });
});
