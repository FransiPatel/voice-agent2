import tally from './tally-bills-receivable.csv?raw';
import vyapar from './vyapar-sale-report.csv?raw';
import khatabook from './khatabook-customer-ledger.csv?raw';
import busy from './busy-outstanding.csv?raw';
import type { BooksAdapterId, SourceFile } from '../books/types';

/** Sample exports bundled with the demo, one per supported source plus an unknown format. */
export const SAMPLE_FILES: Record<BooksAdapterId, SourceFile> = {
  tally: { name: 'tally-bills-receivable.csv', text: tally },
  vyapar: { name: 'vyapar-sale-report.csv', text: vyapar },
  khatabook: { name: 'khatabook-customer-ledger.csv', text: khatabook },
  csv: { name: 'busy-outstanding.csv', text: busy },
};
