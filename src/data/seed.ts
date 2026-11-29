import { dueDate } from '../domain/rules';
import type { AppData } from '../domain/types';
import { DEFAULT_UPI_ID } from '../config';

/** Demo clock start: Wednesday 25 Nov 2026. */
export const DEMO_START = '2026-11-25';

/**
 * Seed (Reset always loads exactly this). Hero: total ₹2,25,000 · late ₹1,80,000 · this week ₹45,000 · promises today 1 · 3 buyers late.
 *  - Patel Industries: ₹85,000, 24 days late, 1 broken promise, promised to pay today
 *  - Gupta Traders: ₹60,000, 25 days late, 2 broken promises
 *  - Shree Packaging: ₹35,000, 10 days late
 *  - Krishna Auto Parts: ₹45,000, due in 4 days
 *  - Mehta Polymers: paid · Shah Plastics: paid
 */
export function seedData(uiLang: AppData['settings']['uiLang'] = 'en'): AppData {
  const bill = (id: string, buyerId: string, billNo: string, date: string, amount: number) =>
    ({ id, buyerId, billNo, date, creditDays: 30, dueDate: dueDate(date, 30), amount, source: 'seed' as const, createdOn: date });
  const buyer = (id: string, name: string, aliases: string[], phone: string, preferredLang: 'en' | 'hi' | 'gu') =>
    ({ id, name, aliases, phone, preferredLang, createdOn: '2026-04-01', source: 'seed' as const });
  return {
    version: 1,
    today: DEMO_START,
    business: { name: 'Ramesh Packaging Works', owner: 'Rameshbhai Patel', city: 'Odhav GIDC, Ahmedabad', phone: '+91 98250 00000', ...(DEFAULT_UPI_ID ? { upiId: DEFAULT_UPI_ID } : {}) },
    buyers: [
      buyer('b-patel', 'Patel Industries', ['पटेल इंडस्ट्रीज', 'પટેલ ઇન્ડસ્ટ્રીઝ'], '919825011111', 'gu'),
      buyer('b-gupta', 'Gupta Traders', ['Guptaji', 'गुप्ता ट्रेडर्स', 'ગુપ્તા ટ્રેડર્સ'], '919879033333', 'hi'),
      buyer('b-shree', 'Shree Packaging', ['श्री पैकेजिंग', 'શ્રી પેકેજિંગ'], '919824055555', 'gu'),
      buyer('b-krishna', 'Krishna Auto Parts', ['कृष्णा ऑटो पार्ट्स', 'કૃષ્ણ ઓટો પાર્ટ્સ'], '919825066666', 'hi'),
      buyer('b-mehta', 'Mehta Polymers', ['मेहता पॉलिमर्स', 'મહેતા પોલિમર્સ'], '919898022222', 'en'),
      buyer('b-shah', 'Shah Plastics', ['शाह प्लास्टिक्स', 'શાહ પ્લાસ્ટિક્સ'], '919824077777', 'gu'),
    ],
    bills: [
      bill('bill-1', 'b-patel', 'PI/2026/118', '2026-10-02', 85000),   // due 1 Nov → 24 days late
      bill('bill-3', 'b-gupta', 'GT/2026/104', '2026-10-01', 60000),   // due 31 Oct → 25 days late
      bill('bill-4', 'b-shree', 'SP/2026/077', '2026-10-16', 35000),   // due 15 Nov → 10 days late
      bill('bill-5', 'b-krishna', 'KA/2026/052', '2026-10-30', 45000), // due 29 Nov → in 4 days
      bill('bill-2', 'b-mehta', 'MP/2026/090', '2026-10-10', 30000),   // paid
      bill('bill-6', 'b-shah', 'SH/2026/061', '2026-10-05', 25000),    // paid
    ],
    payments: [
      { id: 'pay-1', buyerId: 'b-mehta', date: '2026-11-08', amount: 30000, allocations: [{ billId: 'bill-2', amount: 30000 }], unapplied: 0, source: 'seed' },
      { id: 'pay-2', buyerId: 'b-shah', date: '2026-11-03', amount: 25000, allocations: [{ billId: 'bill-6', amount: 25000 }], unapplied: 0, source: 'seed' },
    ],
    promises: [
      { id: 'prm-1', buyerId: 'b-patel', madeOn: '2026-11-05', promisedDate: '2026-11-12', amountDue: 85000, quote: '12 tarikh sudhi aapi daish.', followUpDate: '2026-11-13', via: 'seed' },
      { id: 'prm-2', buyerId: 'b-patel', madeOn: '2026-11-18', promisedDate: '2026-11-25', amountDue: 85000, quote: 'Budhvare chokkas aapi daish, Rameshbhai.', followUpDate: '2026-11-26', via: 'seed' },
      { id: 'prm-3', buyerId: 'b-gupta', madeOn: '2026-11-03', promisedDate: '2026-11-08', amountDue: 60000, quote: 'Agle hafte tak bhej denge.', followUpDate: '2026-11-09', via: 'seed' },
      { id: 'prm-4', buyerId: 'b-gupta', madeOn: '2026-11-12', promisedDate: '2026-11-18', amountDue: 60000, quote: 'Friday tak pakka payment kar denge.', followUpDate: '2026-11-19', via: 'seed' },
    ],
    reminders: [
      { id: 'rem-1', buyerId: 'b-patel', date: '2026-11-04', lang: 'gu', channel: 'whatsapp', status: 'opened',
        text: 'નમસ્તે Patel Industries, બિલ PI/2026/118 (2 ઑક્ટોબર) ના ₹85,000 1 નવેમ્બરથી બાકી છે. કૃપા કરીને ચુકવણી કરશો. આભાર — Ramesh Packaging Works' },
      { id: 'rem-2', buyerId: 'b-patel', date: '2026-11-17', lang: 'gu', channel: 'whatsapp', status: 'opened',
        text: 'નમસ્તે Patel Industries, ₹85,000 હજુ બાકી છે. કૃપા કરીને જલદી ચુકવણી કરશો. આભાર — Ramesh Packaging Works' },
      { id: 'rem-3', buyerId: 'b-gupta', date: '2026-11-02', lang: 'hi', channel: 'whatsapp', status: 'opened',
        text: 'नमस्ते Gupta Traders, बिल GT/2026/104 (1 अक्टूबर) के ₹60,000 31 अक्टूबर से बाकी हैं। कृपया जल्दी भुगतान करें। धन्यवाद — Ramesh Packaging Works' },
      { id: 'rem-4', buyerId: 'b-gupta', date: '2026-11-11', lang: 'hi', channel: 'whatsapp', status: 'opened',
        text: 'नमस्ते Gupta Traders, ₹60,000 अभी बाकी हैं। कृपया जल्दी भुगतान करें। धन्यवाद — Ramesh Packaging Works' },
    ],
    settings: { uiLang, muted: false },
    seq: 100,
  };
}
