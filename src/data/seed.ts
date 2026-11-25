import { dueDate } from '../domain/rules';
import type { AppData } from '../domain/types';

/** Demo clock start: Wednesday 25 Nov 2026. */
export const DEMO_START = '2026-11-25';

/**
 * Seed matching the demo script:
 *  - Patel Industries: ₹85,000, 24 days overdue, one promise broken, second due today
 *  - Mehta Polymers: paid
 *  - Gupta Traders: no bills
 */
export function seedData(): AppData {
  return {
    version: 1,
    today: DEMO_START,
    business: { name: 'Ramesh Packaging Works', owner: 'Rameshbhai Patel', city: 'Odhav GIDC, Ahmedabad', phone: '+91 98250 00000' },
    buyers: [
      { id: 'b-patel', name: 'Patel Industries', aliases: ['पटेल इंडस्ट्रीज', 'પટેલ ઇન્ડસ્ટ્રીઝ'], phone: '919825011111', preferredLang: 'gu', createdOn: '2026-04-01', source: 'seed' },
      { id: 'b-mehta', name: 'Mehta Polymers', aliases: ['मेहता पॉलिमर्स', 'મહેતા પોલિમર્સ'], phone: '919898022222', preferredLang: 'en', createdOn: '2026-04-01', source: 'seed' },
      { id: 'b-gupta', name: 'Gupta Traders', aliases: ['Guptaji', 'गुप्ता ट्रेडर्स', 'ગુપ્તા ટ્રેડર્સ'], phone: '919879033333', preferredLang: 'hi', createdOn: '2026-04-01', source: 'seed' },
    ],
    bills: [
      { id: 'bill-1', buyerId: 'b-patel', billNo: 'PI/2026/118', date: '2026-10-02', creditDays: 30, dueDate: dueDate('2026-10-02', 30), amount: 85000, source: 'seed', createdOn: '2026-10-02' },
      { id: 'bill-2', buyerId: 'b-mehta', billNo: 'MP/2026/090', date: '2026-10-10', creditDays: 30, dueDate: dueDate('2026-10-10', 30), amount: 30000, source: 'seed', createdOn: '2026-10-10' },
    ],
    payments: [
      { id: 'pay-1', buyerId: 'b-mehta', date: '2026-11-08', amount: 30000, allocations: [{ billId: 'bill-2', amount: 30000 }], unapplied: 0, source: 'seed' },
    ],
    promises: [
      { id: 'prm-1', buyerId: 'b-patel', madeOn: '2026-11-05', promisedDate: '2026-11-12', amountDue: 85000, quote: '12 tarikh sudhi aapi daish.', followUpDate: '2026-11-13', via: 'seed' },
      { id: 'prm-2', buyerId: 'b-patel', madeOn: '2026-11-18', promisedDate: '2026-11-25', amountDue: 85000, quote: 'Budhvare chokkas aapi daish, Rameshbhai.', followUpDate: '2026-11-26', via: 'seed' },
    ],
    reminders: [
      { id: 'rem-1', buyerId: 'b-patel', date: '2026-11-04', lang: 'gu', channel: 'whatsapp', simulated: true,
        text: 'નમસ્તે Patel Industries, બિલ PI/2026/118 (2 ઑક્ટોબર) ના ₹85,000 1 નવેમ્બરથી બાકી છે. કૃપા કરીને ચુકવણી કરશો. આભાર — Ramesh Packaging Works' },
      { id: 'rem-2', buyerId: 'b-patel', date: '2026-11-17', lang: 'gu', channel: 'call', simulated: true, reply: 'Budhvare chokkas aapi daish, Rameshbhai.',
        text: 'નમસ્તે Patel Industries, ₹85,000 હજુ બાકી છે. કૃપા કરીને જલદી ચુકવણી કરશો. આભાર — Ramesh Packaging Works' },
    ],
    settings: { uiLang: 'en', muted: false },
    seq: 100,
  };
}
