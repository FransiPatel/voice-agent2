/**
 * Regenerates the import samples:
 *   samples/tally-outstanding-sample.xlsx  (shaped like a TallyPrime "Bills Receivable" export)
 *   public/samples/*                       (copies the app links to from the import screen)
 * Run: node scripts/make-samples.mjs
 */
import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as XLSX from 'xlsx';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
/** Excel date serial (days since 1899-12-30), written as a number with a date format like Tally does. */
const d = s => { const [y, m, dd] = s.split('-').map(Number); return (Date.UTC(y, m - 1, dd) - Date.UTC(1899, 11, 30)) / 86400000; };

const rows = [
  ['Ramesh Packaging Works'],
  ['Bills Receivable'],
  ['1-Apr-2026 to 25-Nov-2026'],
  [],
  ['Date', 'Ref. No.', "Party's Name", 'Pending Amount', 'Due on', 'Overdue by days'],
  [d('2026-10-17'), 'TI/2026/0412', 'Krishna Auto Parts', 60000, d('2026-11-16'), 9],
  [d('2026-10-30'), 'TI/2026/0431', 'Shree Packaging', 42000, d('2026-11-29'), ''],
  [d('2026-10-05'), 'TI/2026/0398', 'Om Sai Traders', 38500, d('2026-11-04'), 21],
  [d('2026-10-12'), 'TI/2026/0405', 'Om Sai Traders', 21500, d('2026-11-11'), 14],
  [d('2026-10-20'), 'TI/2026/0419', 'Vardhman Fabrics', 74000, d('2026-11-19'), 6],
  [d('2026-11-02'), 'TI/2026/0440', 'Ganesh Hardware Stores', 15750, d('2026-12-02'), ''],
  [d('2026-11-08'), 'TI/2026/0447', 'Navkar Polymers', '1,25,000.00 Dr', d('2026-12-08'), ''],
  [d('2026-11-10'), 'TI/2026/0450', 'Mehta Polymers', '8,000.00 Cr', '', ''],
  [],
  ['Grand Total', '', '', 376750, '', ''],
];

const ws = XLSX.utils.aoa_to_sheet(rows);
for (const addr of Object.keys(ws)) {
  const c = ws[addr];
  if (addr.startsWith('!') || !c) continue;
  if (c.t === 'n' && /^[AE]\d/.test(addr)) c.z = 'd-mmm-yyyy';
  if (c.t === 'n' && addr.startsWith('D')) c.z = '#,##0.00 "Dr"';
}
ws['!cols'] = [{ wch: 12 }, { wch: 14 }, { wch: 26 }, { wch: 16 }, { wch: 12 }, { wch: 15 }];
const wb = XLSX.utils.book_new();
XLSX.utils.book_append_sheet(wb, ws, 'Bills Receivable');

mkdirSync(join(root, 'samples'), { recursive: true });
mkdirSync(join(root, 'public', 'samples'), { recursive: true });
writeFileSync(join(root, 'samples', 'tally-outstanding-sample.xlsx'), XLSX.write(wb, { type: 'buffer', bookType: 'xlsx', cellDates: false }));
for (const f of ['tally-outstanding-sample.xlsx', 'duenote-sample.csv']) copyFileSync(join(root, 'samples', f), join(root, 'public', 'samples', f));
console.log('samples written');
