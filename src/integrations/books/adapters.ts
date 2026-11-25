import { diffDays, fromISO, parseLooseDate } from '../../domain/dates';
import { parseMoney } from '../../domain/money';
import { dueDate } from '../../domain/rules';
import type { ISODate, RecordSource } from '../../domain/types';
import { normHeader, parseCsv, toCsv } from './csv';
import type { BooksAdapter, BooksAdapterId, ColumnMapping, ExportFile, ImportOutcome, ImportedBill, PaymentExportRow, SkippedRow, SourceFile } from './types';

const DEFAULT_CREDIT = 30;
const pad = (n: number) => String(n).padStart(2, '0');
const ddmmyyyy = (d: ISODate, sep = '-') => { const x = fromISO(d); return `${pad(x.getUTCDate())}${sep}${pad(x.getUTCMonth() + 1)}${sep}${x.getUTCFullYear()}`; };

function col(headers: string[], name?: string): number {
  if (!name) return -1;
  const n = normHeader(name);
  return headers.findIndex(h => normHeader(h) === n);
}

/** Shared row reader: turns mapped CSV rows into bills, with clear reasons for every skipped row. */
export function readMappedRows(headers: string[], rows: string[][], m: ColumnMapping, opts: { defaultCreditDays?: number; today?: ISODate } = {}): { bills: ImportedBill[]; skipped: SkippedRow[] } {
  const ix = {
    buyer: col(headers, m.buyerName), amount: col(headers, m.amount), billNo: col(headers, m.billNo), date: col(headers, m.date),
    due: col(headers, m.dueDate), days: col(headers, m.creditDays), phone: col(headers, m.phone),
  };
  const bills: ImportedBill[] = [], skipped: SkippedRow[] = [];
  rows.forEach((r, k) => {
    const row = k + 2;
    const buyerName = (r[ix.buyer] ?? '').trim();
    const amount = parseMoney(r[ix.amount] ?? '');
    if (!buyerName) { skipped.push({ row, reason: 'No buyer name' }); return; }
    if (amount === null) { skipped.push({ row, reason: 'Amount not readable' }); return; }
    if (amount <= 0) { skipped.push({ row, reason: 'Nothing pending (already paid)' }); return; }
    const date = ix.date >= 0 ? parseLooseDate(r[ix.date] ?? '') : null;
    let due = ix.due >= 0 ? parseLooseDate(r[ix.due] ?? '') : null;
    const daysRaw = ix.days >= 0 ? Number((r[ix.days] ?? '').replace(/[^\d]/g, '')) : NaN;
    let creditDays = Number.isFinite(daysRaw) && (r[ix.days] ?? '').trim() !== '' ? daysRaw : NaN;
    const billDate = date ?? (due && Number.isFinite(creditDays) ? dueDate(due, -creditDays) : due) ?? opts.today ?? null;
    if (!billDate) { skipped.push({ row, reason: 'No bill date or due date' }); return; }
    if (!due) due = dueDate(billDate, Number.isFinite(creditDays) ? creditDays : opts.defaultCreditDays ?? DEFAULT_CREDIT);
    if (!Number.isFinite(creditDays)) creditDays = Math.max(0, diffDays(due, billDate));
    const billNo = (ix.billNo >= 0 ? r[ix.billNo] : '')?.trim() || `${buyerName.split(/\s+/).map(w => w[0]).join('').toUpperCase()}-${billDate.replace(/-/g, '')}-${Math.round(amount)}`;
    const phone = ix.phone >= 0 ? (r[ix.phone] ?? '').replace(/[^\d]/g, '') || undefined : undefined;
    bills.push({ row, billNo, buyerName, phone, date: billDate, creditDays, dueDate: due, amount });
  });
  return { bills, skipped };
}

/** Header synonyms used to pre-fill the column-mapping screen for unknown formats. */
const SYNONYMS: Record<keyof ColumnMapping, string[]> = {
  buyerName: ['party', 'partyname', 'partysname', 'customer', 'customername', 'buyer', 'name', 'ledger', 'account', 'client', 'debtor'],
  amount: ['pendingamount', 'balancedue', 'balance', 'outstanding', 'amtoutstanding', 'due', 'amount', 'amt', 'total', 'billamount', 'value'],
  billNo: ['refno', 'billno', 'bill', 'invoiceno', 'invoice', 'voucherno', 'ref', 'reference', 'docno'],
  date: ['date', 'billdate', 'billdt', 'invoicedate', 'voucherdate', 'docdate'],
  dueDate: ['dueon', 'duedate', 'collectiondate', 'paybydate'],
  creditDays: ['creditdays', 'crdays', 'credit', 'terms', 'creditperiod'],
  phone: ['phone', 'mobile', 'mobilenumber', 'partyphone', 'contact', 'whatsapp'],
};

export function guessMapping(headers: string[]): Partial<ColumnMapping> {
  const used = new Set<string>(); const out: Partial<ColumnMapping> = {};
  (Object.keys(SYNONYMS) as (keyof ColumnMapping)[]).forEach(f => {
    for (const syn of SYNONYMS[f]) {
      const h = headers.find(x => !used.has(x) && normHeader(x) === syn) ?? headers.find(x => !used.has(x) && normHeader(x).includes(syn) && syn.length >= 4);
      if (h) { out[f] = h; used.add(h); break; }
    }
  });
  return out;
}

function readFile(file: SourceFile): { headers: string[]; rows: string[][] } | null {
  const all = parseCsv(file.text);
  if (all.length < 1) return null;
  return { headers: all[0], rows: all.slice(1) };
}

const hasAll = (headers: string[], names: string[]) => names.every(n => headers.some(h => normHeader(h) === normHeader(n)));

abstract class FixedFormatAdapter implements BooksAdapter {
  abstract readonly id: BooksAdapterId;
  abstract readonly label: string;
  protected abstract readonly source: RecordSource;
  protected abstract readonly signature: string[];
  protected abstract readonly mapping: ColumnMapping;
  detect(headers: string[]) { return hasAll(headers, this.signature); }
  importBills(file: SourceFile, opts: { mapping?: ColumnMapping; defaultCreditDays?: number } = {}): ImportOutcome {
    const f = readFile(file);
    if (!f || !f.rows.length) return { ok: false, reason: 'empty', message: 'The file has no rows.' };
    if (!opts.mapping && !this.detect(f.headers)) return { ok: false, reason: 'needs-mapping', headers: f.headers, sampleRows: f.rows.slice(0, 3), guess: guessMapping(f.headers) };
    const mapping = opts.mapping ?? this.mapping;
    const { bills, skipped } = this.read(f.headers, f.rows, mapping, opts.defaultCreditDays);
    return { ok: true, result: { adapter: this.id, source: this.source, headers: f.headers, mapping, bills, skipped } };
  }
  protected read(headers: string[], rows: string[][], m: ColumnMapping, defaultCreditDays?: number) { return readMappedRows(headers, rows, m, { defaultCreditDays }); }
  abstract exportPayments(rows: PaymentExportRow[], today: ISODate): ExportFile;
}

/** Tally Prime "Bills Receivable" report exported as CSV. */
export class TallyCsvAdapter extends FixedFormatAdapter {
  readonly id = 'tally' as const; readonly label = 'Tally'; protected readonly source = 'tally' as const;
  protected readonly signature = ["Party's Name", 'Pending Amount'];
  protected readonly mapping: ColumnMapping = { buyerName: "Party's Name", amount: 'Pending Amount', billNo: 'Ref. No.', date: 'Date', dueDate: 'Due on' };
  /** Receipt vouchers in the column layout Tally's CSV/Excel import templates use. */
  exportPayments(rows: PaymentExportRow[], today: ISODate): ExportFile {
    const body = rows.map(r => [ddmmyyyy(r.date), 'Receipt', r.buyerName, r.amount.toFixed(2), r.billNos.join(' / '), `Recorded by DueNote (${r.paymentId})`]);
    return { filename: `duenote-payments-tally-${today}.csv`, mimeType: 'text/csv', content: toCsv([['Date', 'Voucher Type', 'Party Ledger', 'Amount', 'Against Ref', 'Narration'], ...body]) };
  }
}

/** Vyapar "Sale report" export. Rows with nothing due are skipped. */
export class VyaparCsvAdapter extends FixedFormatAdapter {
  readonly id = 'vyapar' as const; readonly label = 'Vyapar'; protected readonly source = 'vyapar' as const;
  protected readonly signature = ['Invoice No', 'Party Name', 'Balance Due'];
  protected readonly mapping: ColumnMapping = { buyerName: 'Party Name', amount: 'Balance Due', billNo: 'Invoice No', date: 'Invoice Date', dueDate: 'Due Date', phone: 'Party Phone' };
  exportPayments(rows: PaymentExportRow[], today: ISODate): ExportFile {
    const body = rows.map(r => [ddmmyyyy(r.date, '/'), r.buyerName, r.amount, r.billNos.join(' / '), 'Payment-In recorded by DueNote']);
    return { filename: `duenote-payments-vyapar-${today}.csv`, mimeType: 'text/csv', content: toCsv([['Date', 'Party Name', 'Received Amount', 'Reference', 'Description'], ...body]) };
  }
}

/**
 * Khatabook customer ledger export: "You Gave" = credit given (a bill), "You Got" = money received.
 * Khatabook has no bill numbers, so each "You Gave" entry becomes a bill and "You Got" entries
 * reduce that customer's oldest entries first.
 */
export class KhatabookCsvAdapter extends FixedFormatAdapter {
  readonly id = 'khatabook' as const; readonly label = 'Khatabook'; protected readonly source = 'khatabook' as const;
  protected readonly signature = ['Customer Name', 'Entry', 'Amount'];
  protected readonly mapping: ColumnMapping = { buyerName: 'Customer Name', amount: 'Amount', date: 'Date', dueDate: 'Collection Date', phone: 'Mobile Number' };
  protected read(headers: string[], rows: string[][], m: ColumnMapping, defaultCreditDays?: number) {
    const entry = col(headers, 'Entry');
    const gave: string[][] = [], got: { buyer: string; amount: number; row: number }[] = [];
    const skippedPre: SkippedRow[] = [];
    rows.forEach((r, k) => {
      const e = normHeader(r[entry] ?? '');
      if (e.includes('gave')) gave.push(r);
      else if (e.includes('got')) got.push({ buyer: (r[col(headers, m.buyerName)] ?? '').trim(), amount: parseMoney(r[col(headers, m.amount)] ?? '') ?? 0, row: k + 2 });
      else skippedPre.push({ row: k + 2, reason: 'Unknown entry type' });
    });
    const { bills, skipped } = readMappedRows(headers, gave, m, { defaultCreditDays });
    // fix row numbers (readMappedRows counted only "gave" rows)
    bills.forEach(b => { b.row = rows.indexOf(gave[b.row - 2]) + 2; b.billNo = `KB-${b.billNo}`; });
    for (const g of got) {
      let left = g.amount;
      for (const b of bills.filter(x => x.buyerName === g.buyer).sort((a, c) => a.dueDate.localeCompare(c.dueDate))) {
        const a = Math.min(left, b.amount); b.amount -= a; left -= a; if (left <= 0) break;
      }
      skippedPre.push({ row: g.row, reason: `"You Got" ${g.amount} applied to earlier entries` });
    }
    const open = bills.filter(b => b.amount > 0);
    bills.filter(b => b.amount <= 0).forEach(b => skippedPre.push({ row: b.row, reason: 'Nothing pending (settled in Khatabook)' }));
    return { bills: open, skipped: [...skipped, ...skippedPre].sort((a, c) => a.row - c.row) };
  }
  exportPayments(rows: PaymentExportRow[], today: ISODate): ExportFile {
    const body = rows.map(r => [r.buyerName, ddmmyyyy(r.date), 'You Got', r.amount, `DueNote ${r.paymentId}${r.billNos.length ? ' · ' + r.billNos.join(' / ') : ''}`]);
    return { filename: `duenote-payments-khatabook-${today}.csv`, mimeType: 'text/csv', content: toCsv([['Customer Name', 'Date', 'Entry', 'Amount', 'Details'], ...body]) };
  }
}

/** Any other CSV: always goes through the column-mapping screen. */
export class GenericCsvAdapter implements BooksAdapter {
  readonly id = 'csv' as const; readonly label = 'Other CSV';
  detect() { return false; }
  importBills(file: SourceFile, opts: { mapping?: ColumnMapping; defaultCreditDays?: number } = {}): ImportOutcome {
    const f = readFile(file);
    if (!f || !f.rows.length) return { ok: false, reason: 'empty', message: 'The file has no rows.' };
    if (!opts.mapping) return { ok: false, reason: 'needs-mapping', headers: f.headers, sampleRows: f.rows.slice(0, 3), guess: guessMapping(f.headers) };
    const missing = [opts.mapping.buyerName, opts.mapping.amount].filter(h => col(f.headers, h) < 0);
    if (missing.length) return { ok: false, reason: 'invalid', message: `Column not found: ${missing.join(', ')}` };
    const { bills, skipped } = readMappedRows(f.headers, f.rows, opts.mapping, { defaultCreditDays: opts.defaultCreditDays });
    return { ok: true, result: { adapter: 'csv', source: 'csv', headers: f.headers, mapping: opts.mapping, bills, skipped } };
  }
  exportPayments(rows: PaymentExportRow[], today: ISODate): ExportFile {
    const body = rows.map(r => [r.date, r.buyerName, r.amount, r.billNos.join(' / '), r.paymentId]);
    return { filename: `duenote-payments-${today}.csv`, mimeType: 'text/csv', content: toCsv([['date', 'buyer', 'amount', 'bills', 'payment_id'], ...body]) };
  }
}

export const BOOKS_ADAPTERS: Record<BooksAdapterId, BooksAdapter> = {
  tally: new TallyCsvAdapter(),
  vyapar: new VyaparCsvAdapter(),
  khatabook: new KhatabookCsvAdapter(),
  csv: new GenericCsvAdapter(),
};

/** Which known format a file is in, if any (used when the owner picks "Other CSV" with a Tally file). */
export function detectAdapter(text: string): BooksAdapterId | null {
  const f = parseCsv(text);
  if (!f.length) return null;
  for (const a of Object.values(BOOKS_ADAPTERS)) if (a.detect(f[0])) return a.id;
  return null;
}
