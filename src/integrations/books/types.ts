import type { ISODate } from '../../domain/types';

export type BooksAdapterId = 'tally' | 'vyapar' | 'khatabook' | 'csv';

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

/**
 * Accounting software connector. Import is one shared CSV/Excel reader (see fileImport.ts);
 * adapters only write a payments CSV in each app's layout, which the owner imports there by hand.
 * Nothing is written back to Tally / Vyapar / Khatabook automatically.
 */
export interface BooksAdapter {
  readonly id: BooksAdapterId;
  readonly label: string;
  exportPayments(rows: PaymentExportRow[], today: ISODate): ExportFile;
}
