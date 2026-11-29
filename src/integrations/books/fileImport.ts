/**
 * CSV / Excel import, entirely in the browser (SheetJS). Nothing is uploaded.
 *
 * Supported format (documented in README and on the import screen):
 *   required: buyer_name, amount_due
 *   optional: phone, due_date (YYYY-MM-DD or DD/MM/YYYY), bill_no, bill_date, language (gu / hi / en)
 * Common headers from Tally / Vyapar / myBillBook / Khatabook / Excel are accepted as aliases (case-insensitive).
 *
 * `parseImportRows` is pure (rows in → preview out) so it can be unit-tested without a browser.
 */
import type { WorkBook } from 'xlsx';
import { addDays, isISODate, parseLooseDate, toISO } from '../../domain/dates';
import { normaliseIndianMobile } from '../../domain/phone';
import type { ISODate, Lang, RecordSource } from '../../domain/types';

export type ImportField = 'buyer_name' | 'amount_due' | 'phone' | 'due_date' | 'bill_no' | 'bill_date' | 'language';

export const REQUIRED_FIELDS: ImportField[] = ['buyer_name', 'amount_due'];
export const OPTIONAL_FIELDS: ImportField[] = ['phone', 'due_date', 'bill_no', 'bill_date', 'language'];

/** Accepted header spellings, compared after lower-casing and removing everything except a–z / 0–9. Order = priority. */
export const HEADER_ALIASES: Record<ImportField, string[]> = {
  buyer_name: ['buyer_name', 'Buyer Name', 'Buyer', "Party's Name", 'Party Name', 'Party', 'Customer', 'Customer Name', 'Name', 'Ledger Name', 'Particulars'],
  amount_due: ['amount_due', 'Amount Due', 'Pending Amount', 'Balance Due', 'Balance', 'Outstanding', 'Outstanding Amount', 'Closing Balance', 'Amount'],
  due_date: ['due_date', 'Due Date', 'Due on', 'Due Dt'],
  phone: ['phone', 'Phone No', 'Phone Number', 'Mobile', 'Mobile No', 'Mobile Number', 'Contact No', 'WhatsApp'],
  bill_no: ['bill_no', 'Bill No', 'Ref. No.', 'Ref No', 'Reference', 'Invoice No', 'Invoice Number', 'Voucher No', 'Bill Number'],
  bill_date: ['bill_date', 'Bill Date', 'Date', 'Invoice Date', 'Voucher Date'],
  language: ['language', 'Lang'],
};

const norm = (h: unknown) => String(h ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');
const ALIAS_KEYS = Object.fromEntries(Object.entries(HEADER_ALIASES).map(([f, list]) => [f, list.map(norm)])) as Record<ImportField, string[]>;
/** Order fields are claimed in, so "Pending Amount" wins over a later plain "Amount" and "Due Date" is never read as the bill date. */
const CLAIM_ORDER: ImportField[] = ['buyer_name', 'amount_due', 'due_date', 'phone', 'bill_no', 'bill_date', 'language'];

export const DEFAULT_CREDIT_DAYS = 30;

export interface ImportRow {
  /** row number as shown in Excel (1-based) */
  row: number;
  buyerName: string;
  amount: number;
  billDate: ISODate;
  dueDate: ISODate;
  billNo?: string;
  /** normalised Indian mobile, 91XXXXXXXXXX */
  phone?: string;
  lang?: Lang;
}

export interface ImportIssue { row: number; reason: string }

export interface ParsedImport {
  fileName: string;
  source: RecordSource;
  /** header found on this (1-based) row */
  headerRow: number;
  /** which file header was used for each field */
  columns: Partial<Record<ImportField, string>>;
  rows: ImportRow[];
  /** rows not imported, with the reason */
  skipped: ImportIssue[];
  /** rows imported, but part of the row was ignored (bad phone, unreadable date…) */
  warnings: ImportIssue[];
  buyers: number;
  bills: number;
  total: number;
}

export type ParseOutcome = { ok: true; result: ParsedImport } | { ok: false; error: string };

/* ---------------- cell readers ---------------- */

/** Excel serial date (days since 1899-12-30) → ISO. */
function excelSerialToISO(n: number): ISODate | null {
  if (!Number.isFinite(n) || n < 20000 || n > 80000) return null; // 1954…2119
  return toISO(new Date(Date.UTC(1899, 11, 30) + Math.floor(n) * 86_400_000));
}

/** Date cell: Excel serial, JS Date, YYYY-MM-DD, DD/MM/YYYY, DD-MM-YYYY, 17-Oct-2026. `undefined` = blank, `null` = not understood. */
export function readDate(v: unknown): ISODate | null | undefined {
  if (v === null || v === undefined || (typeof v === 'string' && !v.trim())) return undefined;
  if (v instanceof Date) return Number.isNaN(v.getTime()) ? null : toISO(new Date(Date.UTC(v.getFullYear(), v.getMonth(), v.getDate())));
  if (typeof v === 'number') return excelSerialToISO(v);
  const s = String(v).trim();
  if (/^\d{5}(\.\d+)?$/.test(s)) return excelSerialToISO(Number(s));
  const iso = s.slice(0, 10);
  if (/^\d{4}-\d{2}-\d{2}/.test(s) && isISODate(iso)) return iso;
  return parseLooseDate(s);
}

export type MoneyCell = { kind: 'ok'; value: number } | { kind: 'cr'; value: number } | { kind: 'blank' } | { kind: 'bad' };

/** Amount cell: 125000, "1,25,000", "₹ 1,25,000.00", "60,000.00 Dr", "5,000 Cr", "(1,200)", "-500". */
export function readMoney(v: unknown): MoneyCell {
  if (v === null || v === undefined) return { kind: 'blank' };
  if (typeof v === 'number') return Number.isFinite(v) ? { kind: 'ok', value: v } : { kind: 'bad' };
  let s = String(v).trim();
  if (!s) return { kind: 'blank' };
  let cr = false;
  const suffix = s.match(/\s*(dr|cr)\.?$/i);
  if (suffix) { cr = suffix[1].toLowerCase() === 'cr'; s = s.slice(0, suffix.index); }
  s = s.replace(/^(rs\.?|inr|₹)\s*/i, '').replace(/[₹,\s]/g, '');
  let neg = false;
  if (/^\(.*\)$/.test(s)) { neg = true; s = s.slice(1, -1); }
  if (!/^[-+]?\d+(\.\d+)?$/.test(s)) return { kind: 'bad' };
  let n = Number(s);
  if (neg) n = -n;
  return cr ? { kind: 'cr', value: Math.abs(n) } : { kind: 'ok', value: n };
}

const LANGS: Record<string, Lang> = {
  gu: 'gu', guj: 'gu', gujarati: 'gu', 'ગુજરાતી': 'gu',
  hi: 'hi', hin: 'hi', hindi: 'hi', 'हिंदी': 'hi', 'हिन्दी': 'hi',
  en: 'en', eng: 'en', english: 'en',
};

const isTotalRow = (name: string) => /^(grand\s*|sub\s*-?\s*)?totals?\b/i.test(name.trim());
const cellText = (v: unknown) => (v instanceof Date ? toISO(v) : String(v ?? '').trim());
const round2 = (n: number) => Math.round(n * 100) / 100;

/* ---------------- header detection ---------------- */

function mapHeaders(row: unknown[]): Partial<Record<ImportField, number>> {
  const keys = row.map(norm);
  const used = new Set<number>();
  const out: Partial<Record<ImportField, number>> = {};
  for (const f of CLAIM_ORDER) {
    for (const alias of ALIAS_KEYS[f]) {
      const i = keys.findIndex((k, idx) => k && !used.has(idx) && k === alias);
      if (i >= 0) { out[f] = i; used.add(i); break; }
    }
  }
  return out;
}

/* ---------------- the parser ---------------- */

/**
 * Rows of cells (as SheetJS gives them with header:1) → preview.
 * `firstRowNumber` is the Excel row number of rows[0] (1 unless the sheet starts lower).
 */
export function parseImportRows(rows: unknown[][], opts: { fileName: string; source: RecordSource; today: ISODate; firstRowNumber?: number }): ParseOutcome {
  const base = opts.firstRowNumber ?? 1;
  let headerIdx = -1, map: Partial<Record<ImportField, number>> = {};
  for (let i = 0; i < Math.min(rows.length, 15); i++) {
    const m = mapHeaders(rows[i] ?? []);
    if (m.buyer_name !== undefined && m.amount_due !== undefined) { headerIdx = i; map = m; break; }
  }
  if (headerIdx < 0) {
    return { ok: false, error: 'Could not find the required columns buyer_name and amount_due (or aliases like "Party\'s Name" and "Pending Amount") in the first 15 rows.' };
  }
  const header = rows[headerIdx];
  const columns: Partial<Record<ImportField, string>> = {};
  (Object.keys(map) as ImportField[]).forEach(f => { columns[f] = cellText(header[map[f]!]); });

  const get = (r: unknown[], f: ImportField) => (map[f] === undefined ? undefined : r[map[f]!]);
  const out: ImportRow[] = [], skipped: ImportIssue[] = [], warnings: ImportIssue[] = [];

  for (let i = headerIdx + 1; i < rows.length; i++) {
    const r = rows[i] ?? [];
    const rowNo = base + i;
    if (r.every(c => cellText(c) === '')) continue; // blank row
    const name = cellText(get(r, 'buyer_name')).replace(/\s+/g, ' ');
    // "Total" / "Grand Total" may sit in the name column or (as in Tally) in the first column
    const firstText = cellText(r.find(c => cellText(c) !== ''));
    if (isTotalRow(name) || isTotalRow(firstText)) { skipped.push({ row: rowNo, reason: 'Total row' }); continue; }
    if (!name) { skipped.push({ row: rowNo, reason: 'No buyer name' }); continue; }

    const m = readMoney(get(r, 'amount_due'));
    if (m.kind === 'blank') { skipped.push({ row: rowNo, reason: `${name}: no amount` }); continue; }
    if (m.kind === 'bad') { skipped.push({ row: rowNo, reason: `${name}: amount "${cellText(get(r, 'amount_due'))}" not readable` }); continue; }
    if (m.kind === 'cr') { skipped.push({ row: rowNo, reason: `${name}: credit balance (Cr) — the buyer is not in debt` }); continue; }
    if (m.value < 0) { skipped.push({ row: rowNo, reason: `${name}: negative amount — skipped` }); continue; }
    if (m.value === 0) { skipped.push({ row: rowNo, reason: `${name}: nothing due` }); continue; }
    const amount = round2(m.value);

    const due = readDate(get(r, 'due_date'));
    const billD = readDate(get(r, 'bill_date'));
    if (due === null) warnings.push({ row: rowNo, reason: `${name}: due date "${cellText(get(r, 'due_date'))}" not understood — used the default` });
    if (billD === null) warnings.push({ row: rowNo, reason: `${name}: bill date "${cellText(get(r, 'bill_date'))}" not understood — ignored` });
    const dueDate = due ?? (billD ? addDays(billD, DEFAULT_CREDIT_DAYS) : opts.today);
    let billDate = billD ?? addDays(dueDate, -DEFAULT_CREDIT_DAYS);
    if (!billD && billDate > opts.today) billDate = opts.today;
    if (billDate > dueDate) billDate = dueDate;

    const row: ImportRow = { row: rowNo, buyerName: name, amount, billDate, dueDate };
    const billNo = cellText(get(r, 'bill_no'));
    if (billNo) row.billNo = billNo;

    const rawPhone = cellText(get(r, 'phone'));
    if (rawPhone) {
      const p = normaliseIndianMobile(rawPhone);
      if (p) row.phone = p;
      else warnings.push({ row: rowNo, reason: `${name}: phone "${rawPhone}" is not a valid Indian mobile — not saved` });
    }
    const rawLang = cellText(get(r, 'language'));
    if (rawLang) {
      const l = LANGS[rawLang.toLowerCase()];
      if (l) row.lang = l;
      else warnings.push({ row: rowNo, reason: `${name}: language "${rawLang}" not recognised (use gu, hi or en)` });
    }
    out.push(row);
  }

  if (!out.length) return { ok: false, error: skipped.length ? `No rows could be imported. ${skipped.length} row(s) skipped, e.g. row ${skipped[0].row}: ${skipped[0].reason}.` : 'The file has no data rows under the header.' };
  const buyers = new Set(out.map(r => r.buyerName.toLowerCase())).size;
  const total = round2(out.reduce((s, r) => s + r.amount, 0));
  return { ok: true, result: { fileName: opts.fileName, source: opts.source, headerRow: base + headerIdx, columns, rows: out, skipped, warnings, buyers, bills: out.length, total } };
}

/* ---------------- file reading (SheetJS) ---------------- */

export const ACCEPTED_FILES = '.csv,.xlsx,.xls,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel';

const isTextName = (name: string) => /\.(csv|txt)$/i.test(name);

/**
 * Reads a .csv / .xlsx / .xls file and parses it. CSV is read as plain text (raw) so "05/11/2026" stays day-first
 * and "1,25,000" is not reinterpreted by the spreadsheet engine. SheetJS is loaded only when a file is imported.
 */
export async function parseImportFile(data: ArrayBuffer | Uint8Array | string, fileName: string, today: ISODate): Promise<ParseOutcome> {
  const XLSX = await import('xlsx');
  let wb: WorkBook;
  const text = typeof data === 'string' ? data : isTextName(fileName) ? new TextDecoder('utf-8').decode(data) : null;
  try {
    wb = text !== null
      ? XLSX.read(text.replace(/^﻿/, ''), { type: 'string', raw: true })
      : XLSX.read(data, { type: 'array', cellDates: false });
  } catch {
    return { ok: false, error: 'This file could not be read. Save it as .xlsx or .csv and try again.' };
  }
  const source: RecordSource = text !== null ? 'csv' : 'excel';
  let firstError = 'The file is empty.';
  for (const name of wb.SheetNames) {
    const ws = wb.Sheets[name];
    if (!ws || !ws['!ref']) continue;
    const start = XLSX.utils.decode_range(ws['!ref']).s.r;
    const rows = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, raw: true, defval: '', blankrows: true });
    const out = parseImportRows(rows, { fileName, source, today, firstRowNumber: start + 1 });
    if (out.ok) return out;
    if (firstError === 'The file is empty.') firstError = out.error;
  }
  return { ok: false, error: firstError };
}
