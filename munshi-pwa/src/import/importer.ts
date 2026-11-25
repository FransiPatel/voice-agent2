import * as XLSX from 'xlsx';
import type { ISODate } from '../domain/types';
import type { ImportedBill, ImportedBuyer, ImportFailure, ImportResult } from './types';

/* -------------------------------------------------------------------------- */
/* Small helpers                                                               */
/* -------------------------------------------------------------------------- */

const MAX_HEADER_SCAN = 15;
const DEFAULT_CREDIT_DAYS = 30;
const DAY_MS = 86_400_000;

/** Devanagari (U+0966..) and Gujarati (U+0AE6..) digits -> ASCII digits. */
function asciiDigits(s: string): string {
  let out = '';
  for (const ch of s) {
    const c = ch.codePointAt(0)!;
    if (c >= 0x0966 && c <= 0x096f) out += String(c - 0x0966);
    else if (c >= 0x0ae6 && c <= 0x0aef) out += String(c - 0x0ae6);
    else out += ch;
  }
  return out;
}

function isBlank(v: unknown): boolean {
  return v === null || v === undefined || (typeof v === 'string' && v.trim() === '');
}

function cellText(v: unknown): string {
  if (v === null || v === undefined) return '';
  if (typeof v === 'string') return v.trim();
  if (typeof v === 'number') return Number.isFinite(v) ? String(v) : '';
  if (v instanceof Date) return '';
  return String(v).trim();
}

const pad2 = (n: number) => String(n).padStart(2, '0');

function isoFromParts(y: number, m: number, d: number): ISODate | null {
  if (!Number.isInteger(y) || !Number.isInteger(m) || !Number.isInteger(d)) return null;
  if (y < 1900 || y > 2200 || m < 1 || m > 12 || d < 1) return null;
  const dim = new Date(Date.UTC(y, m, 0)).getUTCDate(); // days in month m (m is 1-based => day 0 of next)
  if (d > dim) return null;
  return `${String(y).padStart(4, '0')}-${pad2(m)}-${pad2(d)}`;
}

function partsFromIso(iso: ISODate): [number, number, number] {
  const [y, m, d] = iso.split('-').map(Number);
  return [y, m, d];
}

function addDays(iso: ISODate, days: number): ISODate {
  const [y, m, d] = partsFromIso(iso);
  const t = new Date(Date.UTC(y, m - 1, d) + days * DAY_MS);
  return `${String(t.getUTCFullYear()).padStart(4, '0')}-${pad2(t.getUTCMonth() + 1)}-${pad2(t.getUTCDate())}`;
}

/* -------------------------------------------------------------------------- */
/* Amount parsing                                                              */
/* -------------------------------------------------------------------------- */

/**
 * Parses a money cell. Returns a signed number: receivable ("Dr") is positive,
 * credit ("Cr", parentheses, leading minus) is negative. Null when unparseable.
 */
export function parseAmount(v: unknown): number | null {
  if (typeof v === 'number') return Number.isFinite(v) ? round2(v) : null;
  if (typeof v !== 'string') return null;
  let s = asciiDigits(v).trim();
  if (!s) return null;

  let negative = false;
  let drcr: 'dr' | 'cr' | null = null;

  // trailing / leading Dr / Cr marker (also glued to the number: "500Cr")
  const trail = s.match(/^(.*[\d)])\s*(dr|cr)\.?$/i);
  const lead = trail ? null : s.match(/^(dr|cr)\.?\s*(.+)$/i);
  if (trail) {
    drcr = trail[2].toLowerCase() as 'dr' | 'cr';
    s = trail[1].trim();
  } else if (lead) {
    drcr = lead[1].toLowerCase() as 'dr' | 'cr';
    s = lead[2].trim();
  }

  // parentheses => negative
  const paren = s.match(/^\((.*)\)$/);
  if (paren) {
    negative = true;
    s = paren[1].trim();
  }

  // currency prefixes / suffixes
  s = s.replace(/^(₹|rs\.?|inr)\s*/i, '').replace(/\s*(\/-|-\/)\s*$/, '');
  s = s.replace(/^(₹|rs\.?|inr)\s*/i, '');

  if (s.startsWith('-') || s.startsWith('−')) {
    negative = true;
    s = s.slice(1).trim();
  } else if (s.startsWith('+')) {
    s = s.slice(1).trim();
  }
  s = s.replace(/^(₹|rs\.?|inr)\s*/i, '');

  s = s.replace(/[,\s]/g, '');
  if (!/^(\d+\.?\d*|\.\d+)$/.test(s)) return null;
  let n = parseFloat(s);
  if (!Number.isFinite(n)) return null;
  if (negative) n = -n;
  if (drcr === 'dr') n = Math.abs(n);
  else if (drcr === 'cr') n = -Math.abs(n);
  return round2(n);
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/* -------------------------------------------------------------------------- */
/* Date parsing                                                                */
/* -------------------------------------------------------------------------- */

const MONTHS: Record<string, number> = {
  jan: 1, january: 1, feb: 2, february: 2, mar: 3, march: 3, apr: 4, april: 4,
  may: 5, jun: 6, june: 6, jul: 7, july: 7, aug: 8, august: 8,
  sep: 9, sept: 9, september: 9, oct: 10, october: 10, nov: 11, november: 11,
  dec: 12, december: 12,
};

function fromSerial(n: number): ISODate | null {
  if (!(n >= 30000 && n <= 60000)) return null;
  // 1900 date system with the Lotus leap-year quirk: serial 61 = 1900-03-01, so
  // for any serial > 60 the epoch is 1899-12-30.
  const ms = Date.UTC(1899, 11, 30) + Math.floor(n) * DAY_MS;
  const t = new Date(ms);
  return isoFromParts(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate());
}

function expandYear(y: number, digits: number): number {
  return digits <= 2 ? 2000 + y : y;
}

/** Parses a date cell into 'yyyy-mm-dd'. Never applies a timezone shift. */
export function parseDate(v: unknown, today: ISODate): ISODate | null {
  if (v instanceof Date) {
    if (Number.isNaN(v.getTime())) return null;
    const utcMidnight = v.getUTCHours() === 0 && v.getUTCMinutes() === 0 && v.getUTCSeconds() === 0;
    return utcMidnight
      ? isoFromParts(v.getUTCFullYear(), v.getUTCMonth() + 1, v.getUTCDate())
      : isoFromParts(v.getFullYear(), v.getMonth() + 1, v.getDate());
  }
  if (typeof v === 'number') return fromSerial(v);
  if (typeof v !== 'string') return null;

  const s = asciiDigits(v).trim().replace(/\s+/g, ' ');
  if (!s) return null;

  if (/^\d{5}(\.\d+)?$/.test(s)) return fromSerial(parseFloat(s));

  let m: RegExpMatchArray | null;

  // yyyy-mm-dd / yyyy/mm/dd (optional time part)
  m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:[T ].*)?$/);
  if (m) return isoFromParts(+m[1], +m[2], +m[3]);

  // dd/mm/yyyy, dd-mm-yy, dd.mm.yyyy (optional time part)
  m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4}|\d{2})(?: .*)?$/);
  if (m) return isoFromParts(expandYear(+m[3], m[3].length), +m[2], +m[1]);

  // dd-Mmm-yy, dd Mmm yyyy, dd-Mmm, 15th March 2023
  m = s.match(/^(\d{1,2})(?:st|nd|rd|th)?[-/. ,]*([A-Za-z]{3,9})\.?(?:[-/. ,]*(\d{4}|\d{2}))?$/);
  if (m) {
    const mon = MONTHS[m[2].toLowerCase()];
    if (!mon) return null;
    if (m[3]) return isoFromParts(expandYear(+m[3], m[3].length), mon, +m[1]);
    return isoFromParts(+today.slice(0, 4), mon, +m[1]); // no year: assume current year
  }

  // Mmm dd, yyyy
  m = s.match(/^([A-Za-z]{3,9})\.?[-/. ]*(\d{1,2})(?:st|nd|rd|th)?,?[-/. ]*(\d{4}|\d{2})$/);
  if (m) {
    const mon = MONTHS[m[1].toLowerCase()];
    if (!mon) return null;
    return isoFromParts(expandYear(+m[3], m[3].length), mon, +m[2]);
  }

  return null;
}

/* -------------------------------------------------------------------------- */
/* Header detection                                                            */
/* -------------------------------------------------------------------------- */

type ColKind = 'name' | 'pending' | 'amount' | 'due' | 'date' | 'overdue' | 'phone' | 'billno';

interface Rule { kind: ColKind; words: string[]; not?: string[] }

/** Lowercase, drop apostrophes/dots, turn other punctuation into spaces, collapse whitespace. */
function normHeader(s: string): string {
  return asciiDigits(s)
    .toLowerCase()
    .replace(/['’`´.]/g, '')
    .replace(/[^\p{L}\p{N}\p{M}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Order matters: the first rule that matches a header cell wins. */
const RULES: Rule[] = [
  { kind: 'pending', words: ['pending', 'balance', 'outstanding', 'outstandings', 'receivable', 'receivables', 'due amount', 'due amt', 'bal', 'બાકી', 'બેલેન્સ', 'बाकी', 'बकाया', 'शेष'] },
  { kind: 'phone', words: ['phone', 'mobile', 'contact no', 'contact number', 'mob', 'ફોન', 'મોબાઈલ', 'મોબાઇલ', 'फ़ोन', 'फोन', 'मोबाइल'] },
  { kind: 'overdue', words: ['overdue', 'age', 'days', 'day', 'ageing', 'aging', 'મોડું', 'દિવસ', 'दिन', 'विलंब'], not: ['दिनांक'] },
  { kind: 'due', words: ['due on', 'due date', 'due', 'ચુકવણી તારીખ', 'નિયત તારીખ', 'देय तिथि', 'भुगतान तिथि'] },
  { kind: 'date', words: ['date', 'bill date', 'invoice date', 'તારીખ', 'तारीख', 'दिनांक'] },
  { kind: 'billno', words: ['ref', 'ref no', 'bill no', 'invoice no', 'inv no', 'voucher', 'vch no', 'vch'] },
  { kind: 'name', words: ['name', 'party', 'partys name', 'particulars', 'customer', 'ledger', 'account', 'buyer', 'client', 'નામ', 'પાર્ટી', 'ગ્રાહક', 'नाम', 'पार्टी', 'ग्राहक'] },
  { kind: 'amount', words: ['amount', 'amt', 'total', 'રકમ', 'राशि'] },
];

const isAscii = (s: string) => /^[\x00-\x7f]+$/.test(s);

function matchWord(norm: string, w: string): boolean {
  if (isAscii(w)) return ` ${norm} `.includes(` ${w} `);
  return norm.includes(w); // Indic scripts: suffixes are glued to the stem
}

function classify(cell: unknown): ColKind | null {
  if (typeof cell !== 'string') return null;
  const norm = normHeader(cell);
  if (!norm) return null;
  // "Contact Name" is a name column, not a phone column.
  if (/\bcontact\b/.test(norm) && /\bname\b/.test(norm)) return 'name';
  for (const rule of RULES) {
    if (rule.not && rule.not.some((n) => norm.includes(n))) continue;
    if (rule.words.some((w) => matchWord(norm, w))) return rule.kind;
  }
  return null;
}

type ColMap = Partial<Record<ColKind, number>>;

function mapColumns(row: unknown[]): ColMap {
  const map: ColMap = {};
  row.forEach((cell, i) => {
    const k = classify(cell);
    if (k && map[k] === undefined) map[k] = i;
  });
  return map;
}

const TOTAL_RE = /^(grand\s+)?total\b|sub\s*total|^(કુલ|कुल)(?![\p{L}\p{M}])/iu;

/* -------------------------------------------------------------------------- */
/* parseRows                                                                   */
/* -------------------------------------------------------------------------- */

function normName(s: string): string {
  return s.replace(/\s+/g, ' ').trim().toLowerCase();
}

function cleanPhone(v: unknown): string | undefined {
  let s: string;
  if (typeof v === 'number') s = Number.isFinite(v) ? String(Math.round(v)) : '';
  else if (typeof v === 'string') s = asciiDigits(v);
  else return undefined;
  s = s.trim().replace(/[\s\-().]/g, '');
  const m = s.match(/^\+?\d{7,15}$/);
  return m ? s : undefined;
}

/**
 * Parses a 2D array of cells (as produced by SheetJS `{header:1, raw:true, defval:''}`).
 * `headerRow` in the result is the 1-based spreadsheet row number of the header.
 */
export function parseRows(rows: unknown[][], today: ISODate, sheetName = ''): ImportResult {
  const fail = (reason: ImportFailure): ImportResult => ({ ok: false, reason });
  if (!Array.isArray(rows) || rows.every((r) => !Array.isArray(r) || r.every(isBlank))) return fail('empty');

  // ---- locate the header row within the first 15 rows ----
  let headerIdx = -1;
  let cols: ColMap = {};
  let partial: ImportFailure | null = null;
  const limit = Math.min(rows.length, MAX_HEADER_SCAN);
  for (let r = 0; r < limit; r++) {
    const row = rows[r];
    if (!Array.isArray(row)) continue;
    const map = mapColumns(row);
    const hasAmount = map.pending !== undefined || map.amount !== undefined;
    if (map.name !== undefined && hasAmount) {
      headerIdx = r;
      cols = map;
      break;
    }
    if (!partial && row.filter((c) => !isBlank(c)).length >= 2) {
      if (map.name !== undefined) partial = 'no-amount';
      else if (hasAmount) partial = 'no-name';
    }
  }
  if (headerIdx < 0) return fail(partial ?? 'no-header');

  const nameCol = cols.name!;
  const amountCol = cols.pending !== undefined ? cols.pending : cols.amount!;
  const { due: dueCol, date: dateCol, overdue: overdueCol, phone: phoneCol, billno: noCol } = cols;

  // ---- walk the data rows ----
  const byName = new Map<string, ImportedBuyer>();
  const order: ImportedBuyer[] = [];
  let skipped = 0;
  let total = 0;

  for (let r = headerIdx + 1; r < rows.length; r++) {
    const row = rows[r];
    if (!Array.isArray(row) || row.every(isBlank)) continue;

    const name = cellText(row[nameCol]).replace(/\s+/g, ' ');
    if (!name) {
      // "Grand Total" sometimes sits in another column; that is not a skipped data row.
      const isTotal = row.some((c) => typeof c === 'string' && TOTAL_RE.test(c.trim()));
      if (!isTotal) skipped++;
      continue;
    }
    if (TOTAL_RE.test(name)) continue;

    const amount = parseAmount(row[amountCol]);
    if (amount === null || amount <= 0) {
      skipped++;
      continue;
    }

    // dates
    const billDate = dateCol !== undefined ? parseDate(row[dateCol], today) : null;
    const explicitDue = dueCol !== undefined ? parseDate(row[dueCol], today) : null;
    let overdueDays: number | null = null;
    if (overdueCol !== undefined) {
      const o = parseAmount(row[overdueCol]);
      if (o !== null) overdueDays = Math.round(o);
    }
    let due: ISODate;
    if (explicitDue) due = explicitDue;
    else if (billDate) due = addDays(billDate, DEFAULT_CREDIT_DAYS);
    else if (overdueDays !== null) due = addDays(today, -overdueDays);
    else due = today;
    const date = billDate ?? addDays(due, -DEFAULT_CREDIT_DAYS);

    const bill: ImportedBill = { date, due, amount };
    if (noCol !== undefined) {
      const no = cellText(row[noCol]);
      if (no) bill.no = no;
    }

    const key = normName(name);
    let buyer = byName.get(key);
    if (!buyer) {
      buyer = { name, bills: [] };
      byName.set(key, buyer);
      order.push(buyer);
    }
    if (!buyer.phone && phoneCol !== undefined) {
      const p = cleanPhone(row[phoneCol]);
      if (p) buyer.phone = p;
    }
    buyer.bills.push(bill);
    total += amount;
  }

  if (order.length === 0) return fail('empty');
  return {
    ok: true,
    buyers: order,
    total: round2(total),
    sheetName,
    headerRow: headerIdx + 1,
    skippedRows: skipped,
  };
}

/* -------------------------------------------------------------------------- */
/* parseWorkbook                                                               */
/* -------------------------------------------------------------------------- */

const FAIL_RANK: Record<ImportFailure, number> = {
  'no-name': 3, 'no-amount': 3, 'no-header': 2, empty: 1, unreadable: 0,
};

function looksBinary(b: Uint8Array): boolean {
  // ZIP (xlsx) "PK", OLE2 (xls) D0 CF 11 E0, or BIFF/other binary: NUL bytes early on.
  if (b.length >= 2 && b[0] === 0x50 && b[1] === 0x4b) return true;
  if (b.length >= 4 && b[0] === 0xd0 && b[1] === 0xcf && b[2] === 0x11 && b[3] === 0xe0) return true;
  const n = Math.min(b.length, 512);
  for (let i = 0; i < n; i++) if (b[i] === 0) return true;
  return false;
}

/** Reads .xlsx / .xls / .csv bytes and returns the first sheet that parses. */
export function parseWorkbook(data: ArrayBuffer | Uint8Array, today: ISODate, fileName?: string): ImportResult {
  try {
    const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
    if (bytes.length === 0) return { ok: false, reason: 'empty' };

    const isCsvName = !!fileName && /\.(csv|tsv|txt)$/i.test(fileName);
    let wb: XLSX.WorkBook;
    if (isCsvName || !looksBinary(bytes)) {
      // Decode as UTF-8 ourselves (SheetJS would guess a legacy codepage) and keep
      // cells as raw text so "05/03/2024" is never reinterpreted as a US date.
      const text = new TextDecoder('utf-8').decode(bytes).replace(/^﻿/, '');
      wb = XLSX.read(text, { type: 'string', raw: true, cellDates: false });
    } else {
      wb = XLSX.read(bytes, { type: 'array', cellDates: false });
    }

    if (!wb.SheetNames.length) return { ok: false, reason: 'empty' };

    let best: ImportFailure = 'empty';
    for (const name of wb.SheetNames) {
      const ws = wb.Sheets[name];
      if (!ws) continue;
      const rows = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, raw: true, defval: '' });
      const res = parseRows(rows, today, name);
      if (res.ok) return res;
      if (FAIL_RANK[res.reason] > FAIL_RANK[best]) best = res.reason;
    }
    return { ok: false, reason: best };
  } catch {
    return { ok: false, reason: 'unreadable' };
  }
}
