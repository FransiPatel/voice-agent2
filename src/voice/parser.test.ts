import { describe, expect, it } from 'vitest';
import { parse } from './parser';
import { numberToWords } from './numbers';
import { key, translit } from './normalize';
import type { ParseContext } from './types';

const buyers = [
  { id: 'patel', name: 'Patel Industries', aliases: ['पटेल इंडस्ट्रीज', 'પટેલ ઇન્ડસ્ટ્રીઝ'] },
  { id: 'mehta', name: 'Mehta Polymers', aliases: [] },
  { id: 'gupta', name: 'Gupta Traders', aliases: ['गुप्ता ट्रेडर्स'] },
  { id: 'krishna', name: 'Krishna Auto Parts', aliases: [] },
  { id: 'shree', name: 'Shree Packaging', aliases: [] },
];
const ctx = (over: Partial<ParseContext> = {}): ParseContext => ({ buyers, today: '2026-11-25', fallbackLang: 'en', ...over });
const p = (text: string, over: Partial<ParseContext> = {}) => parse({ text }, ctx(over));

describe('normalisation', () => {
  it('folds scripts and spellings together', () => {
    expect(key('chalis')).toBe(key('chaalees'));
    expect(key('चालीस')).toBe(key('chalis'));
    expect(key('ચાલીસ')).toBe(key('chalis'));
    expect(key('hazaar')).toBe(key('hajar'));
    expect(key('हज़ार')).toBe(key('hazaar'));
    expect(translit('गुप्ता')).toBe('guptaa');
  });
});

describe('amounts', () => {
  const cases: [string, number][] = [
    ['Gupta ko 40,000 ka maal diya', 40000],
    ['Gupta ko 40 hazaar ka maal diya', 40000],
    ['Gupta ko chalis hazaar ka maal diya', 40000],
    ['Gupta ko chaalis hajaar ka maal diya', 40000],
    ['Gupta ko dedh lakh ka maal diya', 150000],
    ['Gupta ko saade teen hazaar ka maal diya', 3500],
    ['Gupta ko 4 lakh 85 hazaar ka maal diya', 485000],
    ['Sold forty five thousand worth to Gupta', 45000],
    ['गुप्ता को चालीस हज़ार का माल दिया', 40000],
    ['ગુપ્તાને ચાલીસ હજારનો માલ આપ્યો', 40000],
    ['Gupta ko 40k ka maal diya', 40000],
    ['Shree Packaging na betalis hajar aavya', 42000],
  ];
  it.each(cases)('%s → %d', (text, value) => {
    expect(p(text).fields.amount?.value).toBe(value);
  });

  it('offers similar-sounding amounts when the recogniser is unsure', () => {
    const r = parse({ text: 'Gupta Traders ko fourteen thousand ka maal diya', confidence: 0.6 }, ctx());
    expect(r.fields.amount?.choices).toEqual([14000, 40000]);
  });
  it('offers choices when recogniser alternatives disagree', () => {
    const r = parse({ text: 'Gupta Traders ko 14,000 ka maal diya', alternatives: [
      { text: 'Gupta Traders ko 14,000 ka maal diya', confidence: 0.7 }, { text: 'Gupta Traders ko 40,000 ka maal diya', confidence: 0.6 }] }, ctx());
    expect(r.fields.amount?.choices).toEqual([14000, 40000]);
  });
  it('does not ask when typed (full confidence)', () => {
    expect(p('Gupta Traders ko fourteen thousand ka maal diya').fields.amount?.choices).toBeUndefined();
  });
});

describe('spec utterances', () => {
  it('step 2: sale with credit days', () => {
    const r = p('Gupta Traders ko 40,000 ka maal diya, 30 din ka credit.');
    expect(r.intent).toBe('sale');
    expect(r.fields.buyer).toEqual({ status: 'one', buyerId: 'gupta' });
    expect(r.fields.amount?.value).toBe(40000);
    expect(r.fields.creditDays).toBe(30);
    expect(r.language).toBe('hi');
    expect(r.script).toBe('latin');
  });
  it('step 3: who owes', () => {
    const r = p('Aaj kiska paisa baaki hai?');
    expect(r.intent).toBe('overdue');
    expect(r.language).toBe('hi');
  });
  it('step 4: reminder', () => {
    const r = p('Krishna Auto Parts ko reminder bhejo.');
    expect(r.intent).toBe('reminder');
    expect(r.fields.buyer).toEqual({ status: 'one', buyerId: 'krishna' });
  });
  it('step 4: buyer reply on the call is a promise for Friday 27 Nov', () => {
    const r = p('Friday tak payment kar denge.');
    expect(r.intent).toBe('promise');
    expect(r.fields.promiseDate).toBe('2026-11-27');
  });
  it('step 6: Gujarati payment', () => {
    const r = p('Shree Packaging na 42,000 aavya.');
    expect(r.intent).toBe('payment');
    expect(r.fields.buyer).toEqual({ status: 'one', buyerId: 'shree' });
    expect(r.fields.amount?.value).toBe(42000);
    expect(r.language).toBe('gu');
    expect(r.no).toBe(false);
  });
  it('haan / haa / हाँ are yes; nahi / ના are no', () => {
    for (const y of ['Haan', 'haa', 'हाँ', 'હા', 'yes', 'theek hai']) expect(p(y).yes).toBe(true);
    for (const n of ['nahi', 'ના', 'no', 'na']) expect(p(n).no).toBe(true);
  });
});

describe('dates (today is Wed 25 Nov 2026)', () => {
  const cases: [string, string][] = [
    ['Patel ne kaha Friday tak dega', '2026-11-27'],
    ['Patel shukravar tak dega', '2026-11-27'],
    ['Patel shukravare aapshe', '2026-11-27'],
    ['Patel kal dega', '2026-11-26'],
    ['Patel parso dega', '2026-11-27'],
    ['Patel agle hafte dega', '2026-11-30'],
    ['Patel 15 tareekh tak dega', '2026-12-15'],
    ['Patel 10 din mein dega', '2026-12-05'],
    ['Patel said he will pay by Monday', '2026-11-30'],
    ['Patel agle Friday dega', '2026-12-04'],
  ];
  it.each(cases)('%s → %s', (text, date) => {
    const r = p(text);
    expect(r.intent).toBe('promise');
    expect(r.fields.promiseDate).toBe(date);
  });
  it('"kal maal diya" is yesterday for a sale', () => {
    expect(p('Gupta ko kal 10,000 ka maal diya').fields.saleDate).toBe('2026-11-24');
  });
  it('a bare "15" when DueNote asked for a date', () => {
    expect(p('15', { expect: 'date' }).fields.promiseDate).toBe('2026-12-15');
  });
});

describe('credit days', () => {
  it.each([
    ['Gupta ko 40,000 ka maal diya tees din', 30],
    ['Gupta ko 40,000 ka maal diya, ek mahina credit', 30],
    ['Gupta ko 40,000 ka maal diya do hafte', 14],
    ['Sold 40,000 to Gupta on 45 days credit', 45],
    ['Gupta ko 40,000 ka maal diya, credit 15', 15],
  ] as [string, number][])('%s → %d', (text, days) => { expect(p(text).fields.creditDays).toBe(days); });
  it('bare number when DueNote asked "kitne din?"', () => {
    expect(p('tees', { expect: 'days' }).fields.creditDays).toBe(30);
    expect(p('30', { expect: 'days' }).fields.creditDays).toBe(30);
  });
});

describe('names', () => {
  it('Guptaji → Gupta Traders', () => {
    expect(p('Guptaji ko 10,000 ka maal diya').fields.buyer).toEqual({ status: 'one', buyerId: 'gupta' });
  });
  it('native script names match', () => {
    expect(p('गुप्ता ट्रेडर्स को रिमाइंडर भेजो').fields.buyer).toEqual({ status: 'one', buyerId: 'gupta' });
    expect(p('पटेल को रिमाइंडर भेजो').fields.buyer).toEqual({ status: 'one', buyerId: 'patel' });
  });
  it('misheard spelling still matches', () => {
    expect(p('Krisna Oto Parts ko reminder bhejo').fields.buyer).toEqual({ status: 'one', buyerId: 'krishna' });
    expect(p('Mehtaa Polimers ne 5000 diye').fields.buyer).toEqual({ status: 'one', buyerId: 'mehta' });
  });
  it('two buyers sharing a name → many', () => {
    const r = parse({ text: 'Patel ko reminder bhejo' }, ctx({ buyers: [...buyers, { id: 'pb', name: 'Patel Brothers', aliases: [] }] }));
    expect(r.fields.buyer).toEqual({ status: 'many', buyerIds: ['patel', 'pb'] });
  });
  it('a generic word alone never picks a buyer', () => {
    expect(p('Verma Traders ko 50,000 ka maal diya').fields.buyer).toEqual({ status: 'unknown', name: 'Verma Traders' });
  });
  it('unknown name is extracted for "add new buyer"', () => {
    expect(p('Sold 20,000 to Joshi Electricals on 30 days credit').fields.buyer).toEqual({ status: 'unknown', name: 'Joshi Electricals' });
  });
});

describe('noise and confidence', () => {
  it('gibberish is low confidence with no intent', () => {
    const r = p('shhh krrr');
    expect(r.intent).toBe('none');
    expect(r.confidence).toBeLessThan(0.45);
    expect(r.fields.buyer.status).toBe('none');
  });
  it('a low recogniser score lowers confidence', () => {
    const r = parse({ text: 'Gupta ko maal diya', confidence: 0.3 }, ctx());
    expect(r.confidence).toBeLessThan(0.45);
  });
  it('highlights understood words', () => {
    const r = p('Gupta Traders ko 40,000 ka maal diya, 30 din ka credit.');
    const roles = r.highlights.map(h => `${r.text.slice(h.start, h.end)}:${h.role}`);
    expect(roles).toContain('Gupta:buyer');
    expect(roles).toContain('40,000:amount');
    expect(roles).toContain('30:days');
  });
});

describe('other intents', () => {
  it.each([
    ['undo', 'undo'], ['pichla wapas lo', 'undo'], ['Patel ki dispute file banao', 'dispute'],
    ['Tally ke liye payment export karo', 'export'], ['Who owes me money today?', 'overdue'], ['Mehta ne 10,000 diye', 'payment'],
    ['Patel ko yaad dilao', 'reminder'],
  ] as [string, string][])('%s → %s', (text, intent) => { expect(p(text).intent).toBe(intent); });
});

describe('number → words', () => {
  it('speaks Indian grouping per locale', () => {
    expect(numberToWords(40000, 'hi-Latn')).toBe('chalis hazaar');
    expect(numberToWords(485000, 'en')).toBe('four lakh eighty five thousand');
    expect(numberToWords(42000, 'gu-Latn')).toBe('betalis hajar');
    expect(numberToWords(40000, 'hi')).toBe('चालीस हज़ार');
    expect(numberToWords(30, 'hi-Latn')).toBe('tees');
  });
});
