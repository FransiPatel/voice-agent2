import type { ISODate, RecordSource } from '../../domain/types';

export type BooksAdapterId = 'tally' | 'vyapar' | 'khatabook' | 'csv';

/** Which CSV column holds each field. Values are header names exactly as they appear in the file. */
export interface ColumnMapping {
  buyerName: string;
  amount: string;
  billNo?: string;
  date?: string;
  dueDate?: string;
  creditDays?: string;
  phone?: string;
}

export const MAPPING_FIELDS: { field: keyof ColumnMapping; required: boolean }[] = [
  { field: 'buyerName', required: true }, { field: 'amount', required: true }, { field: 'billNo', required: false },
  { field: 'date', required: false }, { field: 'dueDate', required: false }, { field: 'creditDays', required: false }, { field: 'phone', required: false },
];

/** A bill read from a books export, before it is matched against DueNote's data. */
export interface ImportedBill {
  /** 1-based row number in the file (header = row 1) */
  row: number;
  billNo: string;
  buyerName: string;
  phone?: string;
  date: ISODate;
  creditDays: number;
  dueDate: ISODate;
  /** amount still owed on this bill */
  amount: number;
}

export interface SkippedRow { row: number; reason: string }

export interface ImportResult {
  adapter: BooksAdapterId;
  source: RecordSource;
  headers: string[];
  mapping: ColumnMapping;
  bills: ImportedBill[];
  skipped: SkippedRow[];
}

export type ImportOutcome =
  | { ok: true; result: ImportResult }
  /** The file is not in the adapter's format: show the column-mapping screen. */
  | { ok: false; reason: 'needs-mapping'; headers: string[]; sampleRows: string[][]; guess: Partial<ColumnMapping> }
  | { ok: false; reason: 'empty' | 'invalid'; message: string };

export interface PaymentExportRow {
  paymentId: string;
  date: ISODate;
  buyerName: string;
  amount: number;
  billNos: string[];
}

export interface ExportFile {
  filename: string;
  mimeType: string;
  content: string;
}

export interface SourceFile {
  name: string;
  text: string;
}

/** Accounting software connector. Today: CSV files. Later: Tally XML/ODBC, Vyapar or Khatabook APIs. */
export interface BooksAdapter {
  readonly id: BooksAdapterId;
  readonly label: string;
  /** Does this header row look like this software's export? */
  detect(headers: string[]): boolean;
  importBills(file: SourceFile, opts?: { mapping?: ColumnMapping; defaultCreditDays?: number }): ImportOutcome;
  exportPayments(rows: PaymentExportRow[], today: ISODate): ExportFile;
}
