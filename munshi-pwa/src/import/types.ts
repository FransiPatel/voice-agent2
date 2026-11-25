import type { ISODate } from '../domain/types';

/** One outstanding bill found in a file. `date` and `due` are always filled in by the importer. */
export interface ImportedBill { no?: string; date: ISODate; due: ISODate; amount: number }
export interface ImportedBuyer { name: string; phone?: string; bills: ImportedBill[] }

export type ImportFailure = 'unreadable' | 'empty' | 'no-header' | 'no-name' | 'no-amount';
export type ImportResult =
  | { ok: true; buyers: ImportedBuyer[]; total: number; sheetName: string; headerRow: number; skippedRows: number }
  | { ok: false; reason: ImportFailure };
