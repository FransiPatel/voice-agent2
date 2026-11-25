// Regenerates samples/tally-outstanding.xlsx (TallyPrime "Outstandings > Receivables" shaped).
// Usage: node scripts/make-samples.mjs
import * as XLSX from 'xlsx';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = join(root, 'samples');
mkdirSync(outDir, { recursive: true });

const REPORT_DATE = Date.UTC(2026, 10, 25); // 25-Nov-2026
const serial = (y, m, d) => (Date.UTC(y, m - 1, d) - Date.UTC(1899, 11, 30)) / 86400000;
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const text = (y, m, d) => `${String(d).padStart(2, '0')}-${MON[m - 1]}-${String(y).slice(2)}`;
const money = (n) => n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// [ref, party, amount, billDate[y,m,d], dueDate[y,m,d], dateStyle, amountStyle]
const bills = [
  ['INV-1041', 'Shree Ganesh Traders', 12500, [2026, 9, 12], [2026, 10, 12], 'serial', 'dr'],
  ['INV-1088', 'Shree Ganesh Traders', 27500, [2026, 10, 3], [2026, 11, 2], 'text', 'dr'],
  ['INV-1052', 'Patel & Sons', 45000, [2026, 9, 18], [2026, 10, 18], 'serial', 'plain'],
  ['INV-1060', 'Mehta Textiles', 18000, [2026, 9, 25], [2026, 10, 25], 'text', 'dr'],
  ['INV-1093', 'Mehta Textiles', 22000, [2026, 10, 8], [2026, 11, 7], 'serial', 'plain'],
  ['INV-1066', 'Jay Ambe Enterprises', 62500, [2026, 9, 30], [2026, 10, 30], 'text', 'dr'],
  ['INV-1071', 'Krishna Hardware', 31000, [2026, 10, 1], [2026, 10, 31], 'serial', 'dr'],
  ['INV-1099', 'Krishna Hardware', 14500, [2026, 10, 15], [2026, 11, 14], 'serial', 'plain'],
  ['INV-1112', 'Krishna Hardware', 9000, [2026, 11, 2], [2026, 12, 2], 'text', 'dr'],
  ['INV-1075', 'Om Sai Stores', 28000, [2026, 10, 5], [2026, 11, 4], 'text', 'plain'],
  ['INV-1080', 'Rajesh Kirana', 15500, [2026, 10, 9], [2026, 11, 8], 'serial', 'dr'],
  ['INV-1084', 'Bhavna Fashion', 52000, [2026, 10, 11], [2026, 11, 10], 'text', 'dr'],
  ['INV-1101', 'Hari Om Agencies', 37500, [2026, 10, 20], [2026, 11, 19], 'serial', 'plain'],
  ['INV-1105', 'Sunrise Electricals', 41000, [2026, 10, 24], [2026, 11, 23], 'text', 'dr'],
  ['INV-1108', 'Laxmi Steel Works', 49000, [2026, 10, 28], [2026, 11, 27], 'serial', 'dr'],
  ['INV-1115', 'Dhruv Plastics', 20000, [2026, 11, 5], [2026, 12, 5], 'text', 'plain'],
];

const dateCell = (ymd, style) =>
  style === 'serial' ? { t: 'n', v: serial(...ymd), z: 'dd-mmm-yy' } : text(...ymd);

const total = bills.reduce((s, b) => s + b[2], 0);
if (total !== 485000) throw new Error(`sample total must be 485000, got ${total}`);
if (new Set(bills.map((b) => b[1])).size !== 12) throw new Error('sample must have exactly 12 parties');

const aoa = [
  ['Shree Maruti Distributors Pvt. Ltd.'],
  ['Bills Receivable'],
  ['1-Apr-26 to 25-Nov-26'],
  [],
  ['Date', 'Ref. No.', "Party's Name", 'Pending', 'Due on', 'Overdue by days'],
];
for (const [ref, party, amt, billYmd, dueYmd, dateStyle, amtStyle] of bills) {
  const overdue = Math.max(0, Math.round((REPORT_DATE - Date.UTC(dueYmd[0], dueYmd[1] - 1, dueYmd[2])) / 86400000));
  aoa.push([
    dateCell(billYmd, dateStyle),
    ref,
    party,
    amtStyle === 'dr' ? `${money(amt)} Dr` : amt,
    dateCell(dueYmd, dateStyle),
    overdue || '',
  ]);
}
aoa.push(['', '', 'Grand Total', `${money(total)} Dr`, '', '']);

const ws = XLSX.utils.aoa_to_sheet(aoa);
ws['!merges'] = [
  { s: { r: 0, c: 0 }, e: { r: 0, c: 5 } },
  { s: { r: 1, c: 0 }, e: { r: 1, c: 5 } },
  { s: { r: 2, c: 0 }, e: { r: 2, c: 5 } },
];
ws['!cols'] = [{ wch: 11 }, { wch: 10 }, { wch: 28 }, { wch: 16 }, { wch: 11 }, { wch: 16 }];
const wb = XLSX.utils.book_new();
XLSX.utils.book_append_sheet(wb, ws, 'Bills Receivable');
const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx', cellDates: false });
writeFileSync(join(outDir, 'tally-outstanding.xlsx'), buf);
console.log(`wrote samples/tally-outstanding.xlsx (${bills.length} bills, 12 parties, total ${total})`);
