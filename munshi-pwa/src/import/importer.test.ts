// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseAmount, parseDate, parseRows, parseWorkbook } from './importer';

const TODAY = '2026-11-25';
const samples = join(__dirname, '..', '..', 'samples');
const load = (f: string) => new Uint8Array(readFileSync(join(samples, f)));

function ok(res: ReturnType<typeof parseRows>) {
  if (!res.ok) throw new Error(`expected ok, got ${res.reason}`);
  return res;
}

describe('sample files', () => {
  it('Tally-shaped xlsx: 12 buyers, total 485000, merged parties', () => {
    const r = ok(parseWorkbook(load('tally-outstanding.xlsx'), TODAY, 'tally-outstanding.xlsx'));
    expect(r.buyers).toHaveLength(12);
    expect(r.total).toBe(485000);
    expect(r.sheetName).toBe('Bills Receivable');
    expect(r.headerRow).toBe(5);
    const krishna = r.buyers.find((b) => b.name === 'Krishna Hardware')!;
    expect(krishna.bills).toHaveLength(3);
    expect(krishna.bills.reduce((s, b) => s + b.amount, 0)).toBe(54500);
    expect(r.buyers.find((b) => b.name === 'Shree Ganesh Traders')!.bills).toHaveLength(2);
    expect(r.buyers.find((b) => b.name === 'Mehta Textiles')!.bills).toHaveLength(2);
    // dates are ISO, both serial and text rows; bill numbers kept
    const gt = r.buyers.find((b) => b.name === 'Shree Ganesh Traders')!;
    expect(gt.bills[0]).toMatchObject({ no: 'INV-1041', date: '2026-09-12', due: '2026-10-12', amount: 12500 });
    expect(gt.bills[1]).toMatchObject({ no: 'INV-1088', date: '2026-10-03', due: '2026-11-02', amount: 27500 });
    for (const b of r.buyers) for (const bill of b.bills) {
      expect(bill.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(bill.due).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
    expect(r.buyers.some((b) => /total/i.test(b.name))).toBe(false);
  });

  it('CSV sample parses (Cr skipped, Total skipped, phones cleaned)', () => {
    const r = ok(parseWorkbook(load('party-balances.csv'), TODAY, 'party-balances.csv'));
    expect(r.headerRow).toBe(1);
    expect(r.buyers.map((b) => b.name)).not.toContain('Rajesh Kirana');
    expect(r.buyers).toHaveLength(7);
    expect(r.total).toBe(292000.5);
    expect(r.skippedRows).toBe(1);
    expect(r.buyers.find((b) => b.name === 'Patel & Sons')!.phone).toBe('+919876543210');
    expect(r.buyers.find((b) => b.name === 'Shree Ganesh Traders')!.phone).toBe('9825012345');
    expect(r.buyers.find((b) => b.name === 'Jay Ambe Enterprises')!.bills[0].amount).toBe(125000);
    expect(r.buyers.find((b) => b.name === 'Om Sai Stores')!.bills[0].amount).toBe(8500);
  });

  it('CSV content is detected even without a file name, and Gujarati UTF-8 survives', () => {
    const csv = 'નામ,બાકી\nરમેશ ભાઈ,"૧,૨૫૦"\n';
    const r = ok(parseWorkbook(new TextEncoder().encode(csv), TODAY));
    expect(r.buyers[0].name).toBe('રમેશ ભાઈ');
    expect(r.buyers[0].bills[0].amount).toBe(1250);
  });

  it('CSV dd/mm/yyyy is never read as a US date', () => {
    const csv = 'Party Name,Date,Balance\nA,05/03/2026,1000\n';
    const r = ok(parseWorkbook(new TextEncoder().encode(csv), TODAY, 'x.csv'));
    expect(r.buyers[0].bills[0].date).toBe('2026-03-05');
  });

  it('garbage bytes -> not ok', () => {
    const r = parseWorkbook(new Uint8Array([0, 1, 2, 3, 0, 255, 254, 0]), TODAY, 'a.xlsx');
    expect(r.ok).toBe(false);
  });

  it('empty bytes -> empty', () => {
    expect(parseWorkbook(new Uint8Array(0), TODAY)).toEqual({ ok: false, reason: 'empty' });
  });
});

describe('parseAmount', () => {
  it('handles commas, currency prefixes, Dr/Cr, parentheses, digits', () => {
    expect(parseAmount('1,25,000.50')).toBe(125000.5);
    expect(parseAmount('₹ 5,000')).toBe(5000);
    expect(parseAmount('Rs. 750')).toBe(750);
    expect(parseAmount('INR 1,000')).toBe(1000);
    expect(parseAmount('12,500.00 Dr')).toBe(12500);
    expect(parseAmount('12,500.00Dr')).toBe(12500);
    expect(parseAmount('Dr 300')).toBe(300);
    expect(parseAmount('4,200 Cr')).toBe(-4200);
    expect(parseAmount('Cr. 4200')).toBe(-4200);
    expect(parseAmount('(1,500)')).toBe(-1500);
    expect(parseAmount('-250')).toBe(-250);
    expect(parseAmount('5000/-')).toBe(5000);
    expect(parseAmount(1234.5)).toBe(1234.5);
    expect(parseAmount(' 42 ')).toBe(42);
  });
  it('Indian digits', () => {
    expect(parseAmount('१,२५,०००')).toBe(125000);
    expect(parseAmount('૫૦૦૦.૫૦')).toBe(5000.5);
    expect(parseAmount('₹ ४५०० Dr')).toBe(4500);
  });
  it('unparseable -> null', () => {
    expect(parseAmount('')).toBeNull();
    expect(parseAmount('abc')).toBeNull();
    expect(parseAmount('-')).toBeNull();
    expect(parseAmount(null)).toBeNull();
    expect(parseAmount(undefined)).toBeNull();
    expect(parseAmount(NaN)).toBeNull();
  });
});

describe('parseDate', () => {
  it('Excel serials (1900 system, leap-year quirk)', () => {
    expect(parseDate(45000, TODAY)).toBe('2023-03-15');
    expect(parseDate(45000.75, TODAY)).toBe('2023-03-15');
    expect(parseDate(44927, TODAY)).toBe('2023-01-01');
    expect(parseDate(36526, TODAY)).toBe('2000-01-01');
    expect(parseDate(61, TODAY)).toBeNull(); // out of the plausible range
    expect(parseDate(500, TODAY)).toBeNull();
  });
  it('text formats', () => {
    expect(parseDate('15/03/2023', TODAY)).toBe('2023-03-15');
    expect(parseDate('5-3-23', TODAY)).toBe('2023-03-05');
    expect(parseDate('15.03.2023', TODAY)).toBe('2023-03-15');
    expect(parseDate('15-Mar-23', TODAY)).toBe('2023-03-15');
    expect(parseDate('15 March 2023', TODAY)).toBe('2023-03-15');
    expect(parseDate('1 sep 2024', TODAY)).toBe('2024-09-01');
    expect(parseDate('2023-03-15', TODAY)).toBe('2023-03-15');
    expect(parseDate('2023/3/5', TODAY)).toBe('2023-03-05');
    expect(parseDate('Mar 15, 2023', TODAY)).toBe('2023-03-15');
    expect(parseDate('१५/०३/२०२३', TODAY)).toBe('2023-03-15');
    expect(parseDate('45000', TODAY)).toBe('2023-03-15');
  });
  it('rejects impossible dates and junk', () => {
    expect(parseDate('31/02/2023', TODAY)).toBeNull();
    expect(parseDate('32/01/2023', TODAY)).toBeNull();
    expect(parseDate('15-Foo-23', TODAY)).toBeNull();
    expect(parseDate('hello', TODAY)).toBeNull();
    expect(parseDate('', TODAY)).toBeNull();
    expect(parseDate(null, TODAY)).toBeNull();
  });
  it('Date objects use components, no timezone shift', () => {
    expect(parseDate(new Date(Date.UTC(2023, 2, 15)), TODAY)).toBe('2023-03-15');
    expect(parseDate(new Date(2023, 2, 15), TODAY)).toBe('2023-03-15');
    expect(parseDate(new Date('invalid'), TODAY)).toBeNull();
  });
});

describe('parseRows', () => {
  it('Dr/Cr: Cr bills are skipped, not imported', () => {
    const r = ok(
      parseRows(
        [
          ['Party', 'Balance'],
          ['A', '1,000 Dr'],
          ['B', '500 Cr'],
          ['C', '(200)'],
          ['D', '0'],
        ],
        TODAY,
      ),
    );
    expect(r.buyers.map((b) => b.name)).toEqual(['A']);
    expect(r.total).toBe(1000);
    expect(r.skippedRows).toBe(3);
  });

  it('Indian digits in amounts', () => {
    const r = ok(parseRows([['Name', 'Pending'], ['अ', '१२,५००'], ['બ', '૩,૦૦૦']], TODAY));
    expect(r.total).toBe(15500);
  });

  it('serial dates, dd/mm/yyyy, and due-date derivation', () => {
    const r = ok(
      parseRows(
        [
          ['Party Name', 'Date', 'Due Date', 'Balance'],
          ['A', 45000, 45030, 1000],
          ['B', '15/03/2023', '', 2000],
        ],
        TODAY,
      ),
    );
    expect(r.buyers[0].bills[0]).toMatchObject({ date: '2023-03-15', due: '2023-04-14' });
    expect(r.buyers[1].bills[0]).toMatchObject({ date: '2023-03-15', due: '2023-04-14' }); // date + 30
  });

  it('due only -> date = due - 30; overdue days only -> due = today - days; nothing -> today', () => {
    const a = ok(parseRows([['Party', 'Due on', 'Pending'], ['A', '10/11/2026', 100]], TODAY));
    expect(a.buyers[0].bills[0]).toMatchObject({ due: '2026-11-10', date: '2026-10-11' });

    const b = ok(parseRows([['Party', 'Overdue by days', 'Pending'], ['A', 10, 100]], TODAY));
    expect(b.buyers[0].bills[0]).toMatchObject({ due: '2026-11-15', date: '2026-10-16' });

    const c = ok(parseRows([['Party', 'Pending'], ['A', 100]], TODAY));
    expect(c.buyers[0].bills[0]).toMatchObject({ due: TODAY, date: '2026-10-26' });
  });

  it('plain Date is bill date when a Due column exists too', () => {
    const r = ok(parseRows([['Date', 'Party', 'Due on', 'Pending'], ['01/01/2026', 'A', '15/01/2026', 5]], TODAY));
    expect(r.buyers[0].bills[0]).toMatchObject({ date: '2026-01-01', due: '2026-01-15' });
  });

  it('skips Total / Grand Total / Sub Total rows, blanks not counted', () => {
    const r = ok(
      parseRows(
        [
          ['Party', 'Balance'],
          ['A', 100],
          [],
          ['', ''],
          ['Sub Total', 100],
          ['Total', 100],
          ['Grand Total', '100 Dr'],
          ['કુલ', 100],
          ['कुल', 100],
          ['Kuldeep Traders', 50],
          ['Totalcare Ltd', 70],
        ],
        TODAY,
      ),
    );
    expect(r.buyers.map((b) => b.name)).toEqual(['A', 'Kuldeep Traders', 'Totalcare Ltd']);
    expect(r.skippedRows).toBe(0);
  });

  it('Grand Total in another column is not counted as skipped', () => {
    const r = ok(parseRows([['Date', 'Party', 'Pending'], ['', 'A', 100], ['Grand Total', '', 100]], TODAY));
    expect(r.buyers).toHaveLength(1);
    expect(r.skippedRows).toBe(0);
  });

  it('counts unparseable-amount and nameless rows as skipped', () => {
    const r = ok(parseRows([['Party', 'Balance'], ['A', 'n/a'], ['B', ''], ['', 500], ['C', 10]], TODAY));
    expect(r.buyers.map((b) => b.name)).toEqual(['C']);
    expect(r.skippedRows).toBe(3);
  });

  it('Gujarati headers', () => {
    const r = ok(parseRows([['નામ', 'ફોન', 'બાકી'], ['રમેશ', '98250 12345', '5,000'], ['કુલ', '', '5,000']], TODAY));
    expect(r.buyers).toHaveLength(1);
    expect(r.buyers[0]).toMatchObject({ name: 'રમેશ', phone: '9825012345' });
    expect(r.total).toBe(5000);
  });

  it('Hindi headers', () => {
    const r = ok(
      parseRows([['पार्टी का नाम', 'मोबाइल', 'बाकी राशि', 'दिनांक'], ['सुरेश', '९८२५०१२३४५', '२,५००', '15/03/2026']], TODAY),
    );
    expect(r.buyers[0]).toMatchObject({ name: 'सुरेश', phone: '9825012345' });
    expect(r.buyers[0].bills[0]).toMatchObject({ amount: 2500, date: '2026-03-15', due: '2026-04-14' });
  });

  it('prefers Balance/Pending over generic Amount, in either column order', () => {
    const a = ok(parseRows([['Party', 'Amount', 'Balance'], ['A', 999, 100]], TODAY));
    expect(a.total).toBe(100);
    const b = ok(parseRows([['Party', 'Balance', 'Amount'], ['A', 100, 999]], TODAY));
    expect(b.total).toBe(100);
    const c = ok(parseRows([['Party', 'Total Amount'], ['A', 999]], TODAY));
    expect(c.total).toBe(999); // generic amount used when nothing better exists
  });

  it('header on row 6 below title rows, with merged-cell blanks', () => {
    const r = ok(
      parseRows(
        [
          ['Acme Traders Pvt Ltd', '', '', ''],
          ['Bills Receivable', '', '', ''],
          ['1-Apr-26 to 25-Nov-26', '', '', ''],
          [],
          ['', '', '', ''],
          ['Date', '', "Party's Name", '', 'Pending'],
          ['01-Oct-26', '', 'A', '', '1,000.00 Dr'],
        ],
        TODAY,
      ),
    );
    expect(r.headerRow).toBe(6);
    expect(r.buyers[0].bills[0]).toMatchObject({ amount: 1000, date: '2026-10-01', due: '2026-10-31' });
  });

  it('header beyond row 15 is not found', () => {
    const rows: unknown[][] = Array.from({ length: 15 }, () => ['x', 'y']);
    rows.push(['Party', 'Balance'], ['A', 1]);
    expect(parseRows(rows, TODAY)).toEqual({ ok: false, reason: 'no-header' });
  });

  it('merges same party case/space-insensitively, keeps first spelling and first phone', () => {
    const r = ok(
      parseRows(
        [
          ['Party Name', 'Phone', 'Balance', 'Ref No'],
          ['Shree  Ganesh', '', 100, 'B1'],
          ['shree ganesh ', '+91 98250-12345', 200, 'B2'],
          ['SHREE GANESH', '99999 99999', 300, 'B3'],
        ],
        TODAY,
      ),
    );
    expect(r.buyers).toHaveLength(1);
    expect(r.buyers[0].name).toBe('Shree Ganesh');
    expect(r.buyers[0].phone).toBe('+919825012345');
    expect(r.buyers[0].bills.map((b) => b.no)).toEqual(['B1', 'B2', 'B3']);
    expect(r.total).toBe(600);
  });

  it('numeric phone cells work', () => {
    const r = ok(parseRows([['Name', 'Mobile', 'Outstanding'], ['A', 9825012345, 10]], TODAY));
    expect(r.buyers[0].phone).toBe('9825012345');
  });

  it('header keyword matching ignores punctuation and case', () => {
    const r = ok(parseRows([['PARTY’S NAME', 'Ref. No.', 'Due On', 'OUTSTANDING'], ['A', 'R1', '1-Dec-26', 10]], TODAY));
    expect(r.buyers[0].bills[0]).toMatchObject({ no: 'R1', due: '2026-12-01', amount: 10 });
  });

  describe('failures', () => {
    it('empty', () => {
      expect(parseRows([], TODAY)).toEqual({ ok: false, reason: 'empty' });
      expect(parseRows([[], ['', '']], TODAY)).toEqual({ ok: false, reason: 'empty' });
    });
    it('no-header', () => {
      expect(parseRows([['foo', 'bar'], ['1', '2']], TODAY)).toEqual({ ok: false, reason: 'no-header' });
    });
    it('no-name', () => {
      expect(parseRows([['Phone', 'Balance'], ['9825012345', 100]], TODAY)).toEqual({ ok: false, reason: 'no-name' });
    });
    it('no-amount', () => {
      expect(parseRows([['Party Name', 'Phone'], ['A', '9825012345']], TODAY)).toEqual({ ok: false, reason: 'no-amount' });
    });
    it('header but nothing valid -> empty', () => {
      expect(parseRows([['Party', 'Balance'], ['A', 'xyz'], ['Total', 5]], TODAY)).toEqual({ ok: false, reason: 'empty' });
    });
  });
});
