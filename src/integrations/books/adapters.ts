import { fromISO } from '../../domain/dates';
import type { ISODate } from '../../domain/types';
import { toCsv } from './csv';
import type { BooksAdapter, BooksAdapterId, ExportFile, PaymentExportRow } from './types';

const pad = (n: number) => String(n).padStart(2, '0');
const ddmmyyyy = (d: ISODate, sep = '-') => { const x = fromISO(d); return `${pad(x.getUTCDate())}${sep}${pad(x.getUTCMonth() + 1)}${sep}${x.getUTCFullYear()}`; };

/** Tally: receipt vouchers in the column layout Tally's CSV/Excel import templates use. */
export class TallyCsvAdapter implements BooksAdapter {
  readonly id = 'tally' as const; readonly label = 'Tally';
  exportPayments(rows: PaymentExportRow[], today: ISODate): ExportFile {
    const body = rows.map(r => [ddmmyyyy(r.date), 'Receipt', r.buyerName, r.amount.toFixed(2), r.billNos.join(' / '), `Recorded by DueNote (${r.paymentId})`]);
    return { filename: `duenote-payments-tally-${today}.csv`, mimeType: 'text/csv', content: toCsv([['Date', 'Voucher Type', 'Party Ledger', 'Amount', 'Against Ref', 'Narration'], ...body]) };
  }
}

export class VyaparCsvAdapter implements BooksAdapter {
  readonly id = 'vyapar' as const; readonly label = 'Vyapar';
  exportPayments(rows: PaymentExportRow[], today: ISODate): ExportFile {
    const body = rows.map(r => [ddmmyyyy(r.date, '/'), r.buyerName, r.amount, r.billNos.join(' / '), 'Payment-In recorded by DueNote']);
    return { filename: `duenote-payments-vyapar-${today}.csv`, mimeType: 'text/csv', content: toCsv([['Date', 'Party Name', 'Received Amount', 'Reference', 'Description'], ...body]) };
  }
}

export class KhatabookCsvAdapter implements BooksAdapter {
  readonly id = 'khatabook' as const; readonly label = 'Khatabook';
  exportPayments(rows: PaymentExportRow[], today: ISODate): ExportFile {
    const body = rows.map(r => [r.buyerName, ddmmyyyy(r.date), 'You Got', r.amount, `DueNote ${r.paymentId}${r.billNos.length ? ' · ' + r.billNos.join(' / ') : ''}`]);
    return { filename: `duenote-payments-khatabook-${today}.csv`, mimeType: 'text/csv', content: toCsv([['Customer Name', 'Date', 'Entry', 'Amount', 'Details'], ...body]) };
  }
}

export class GenericCsvAdapter implements BooksAdapter {
  readonly id = 'csv' as const; readonly label = 'CSV';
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
