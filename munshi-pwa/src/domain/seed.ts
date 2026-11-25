import type { AppData, ISODate } from './types';
import { addDays } from '../lib/dates';

export const emptySettings = (): AppData['settings'] => ({ businessName: '', ownerName: '', upi: '', lang: 'gu', voiceOn: true });
export const emptyData = (): AppData => ({ v: 1, buyers: [], bills: [], payments: [], reminders: [], promises: [], settings: emptySettings(), source: null, seq: 100 });

/** Sample ledger from the product brief, dated relative to today: total ₹1,85,000, 3 buyers late. */
export function sampleData(today: ISODate, keep?: AppData['settings']): AppData {
  const d = (n: number) => addDays(today, n);
  const bill = (id: string, buyerId: string, no: string, date: ISODate, creditDays: number, amount: number, paid: number) => ({ id, buyerId, no, date, creditDays, due: addDays(date, creditDays), amount, paid });
  const rem = (id: string, buyerId: string, date: ISODate, lang: 'gu' | 'hi' | 'en', text: string) => ({ id, buyerId, date, lang, text });
  const pr = (id: string, buyerId: string, madeOn: ISODate, promisedDate: ISODate, quote: string, status: 'open' | 'broken', amountDue: number) => ({ id, buyerId, madeOn, promisedDate, quote, status, amountDue });
  return {
    v: 1,
    settings: { ...(keep || emptySettings()), businessName: 'શ્રી પેકેજિંગ', ownerName: 'રમેશભાઈ' },
    source: { kind: 'sample', at: today },
    seq: 300,
    buyers: [
      { id: 'gt', name: 'Gupta Traders', phone: '9825011111', lang: 'hi', aliases: ['ગુપ્તા ટ્રેડર્સ', 'गुप्ता ट्रेडर्स'] },
      { id: 'pa', name: 'Patel Auto Parts', phone: '9825022222', lang: 'gu', aliases: ['પટેલ ઓટો પાર્ટ્સ', 'पटेल ऑटो पार्ट्स'] },
      { id: 'mp', name: 'Mehta Plastics', phone: '9898033333', lang: 'hi', aliases: ['મહેતા પ્લાસ્ટિક્સ', 'मेहता प्लास्टिक्स'] },
      { id: 'gs', name: 'Gupta Steel', phone: '9879044444', lang: 'hi', aliases: ['ગુપ્તા સ્ટીલ', 'गुप्ता स्टील'] },
      { id: 'sp', name: 'Shah Packaging', phone: '9824055555', lang: 'gu', aliases: ['શાહ પેકેજિંગ', 'शाह पैकेजिंग'] },
      { id: 'sh', name: 'Sharma Hardware', phone: '9825066666', lang: 'en', aliases: ['શર્મા હાર્ડવેર', 'शर्मा हार्डवेयर'] }
    ],
    bills: [
      bill('i1', 'gt', 'GT-101', d(-95), 30, 30000, 30000), bill('i2', 'gt', 'GT-118', d(-55), 30, 60000, 0),
      bill('i3', 'pa', 'PA-060', d(-130), 45, 25000, 25000), bill('i4', 'pa', 'PA-072', d(-60), 40, 45000, 0),
      bill('i5', 'mp', 'MP-198', d(-90), 30, 40000, 40000), bill('i6', 'mp', 'MP-210', d(-40), 30, 35000, 0),
      bill('i7', 'gs', 'GS-031', d(-80), 30, 50000, 50000), bill('i8', 'gs', 'GS-044', d(-25), 30, 45000, 0),
      bill('i9', 'sp', 'SP-063', d(-100), 30, 22000, 22000), bill('i10', 'sp', 'SP-077', d(-45), 30, 28000, 28000),
      bill('i11', 'sh', 'SH-015', d(-70), 30, 18000, 18000), bill('i12', 'sh', 'SH-022', d(-35), 15, 12000, 12000)
    ],
    payments: [
      { id: 'y1', buyerId: 'gt', date: d(-60), amount: 30000, applied: ['GT-101'] }, { id: 'y2', buyerId: 'pa', date: d(-85), amount: 25000, applied: ['PA-060'] },
      { id: 'y3', buyerId: 'mp', date: d(-55), amount: 40000, applied: ['MP-198'] }, { id: 'y4', buyerId: 'gs', date: d(-60), amount: 50000, applied: ['GS-031'] },
      { id: 'y5', buyerId: 'sp', date: d(-70), amount: 22000, applied: ['SP-063'] }, { id: 'y6', buyerId: 'sp', date: d(-20), amount: 28000, applied: ['SP-077'] },
      { id: 'y7', buyerId: 'sh', date: d(-45), amount: 18000, applied: ['SH-015'] }, { id: 'y8', buyerId: 'sh', date: d(-15), amount: 12000, applied: ['SH-022'] }
    ],
    reminders: [
      rem('m1', 'gt', d(-18), 'hi', 'नमस्ते Gupta Traders, आपके ₹60,000 बाकी हैं। कृपया जल्दी भुगतान कर दें।'),
      rem('m2', 'pa', d(-16), 'gu', 'નમસ્તે Patel Auto Parts, તમારા ₹45,000 બાકી છે. કૃપા કરીને જલદી ચૂકવી દેશો.'),
      rem('m3', 'pa', d(-9), 'gu', 'નમસ્તે Patel Auto Parts, તમારા ₹45,000 બાકી છે. કૃપા કરીને જલદી ચૂકવી દેશો.'),
      rem('m4', 'pa', d(-4), 'gu', 'નમસ્તે Patel Auto Parts, ₹45,000 હજી બાકી છે. કૃપા કરીને આજે ચૂકવી દેશો.'),
      rem('m5', 'mp', d(-4), 'hi', 'नमस्ते Mehta Plastics, आपके ₹35,000 बाकी हैं। कृपया जल्दी भुगतान कर दें।')
    ],
    promises: [
      pr('r1', 'gt', d(-14), d(-7), 'अगले हफ़्ते तक दे दूँगा।', 'broken', 60000),
      pr('r2', 'pa', d(-14), d(-10), 'પાંચ દિવસમાં મોકલી દઈશું.', 'broken', 45000),
      pr('r3', 'pa', d(-8), d(-3), 'શુક્રવાર સુધી પાક્કું.', 'broken', 45000),
      pr('r4', 'mp', d(-2), d(0), 'आज शाम तक भेज दूँगा।', 'open', 35000)
    ]
  };
}
