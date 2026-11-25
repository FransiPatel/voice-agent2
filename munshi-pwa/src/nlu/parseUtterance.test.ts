import { describe, expect, it } from 'vitest';
import { parseUtterance } from './parseUtterance';
import { sampleData } from '../domain/seed';
import { EXAMPLES } from '../i18n';

const TODAY = '2026-11-25'; // a Wednesday
const buyers = sampleData(TODAY).buyers;
const p = (text: string, confidence = 0.9) => parseUtterance({ text, confidence }, { buyers, today: TODAY, lang: 'gu' });

describe('amounts', () => {
  it.each([
    ['ગુપ્તા ટ્રેડર્સે 40,000 આપ્યા', 40000], ['Gupta Traders paid 40000', 40000], ['Gupta Traders paid 40k', 40000],
    ['ગુપ્તા ટ્રેડર્સે 40 હજાર આપ્યા', 40000], ['गुप्ता ट्रेडर्स ने चालीस हज़ार दिए', 40000], ['Gupta Traders paid forty thousand', 40000],
    ['ગુપ્તા ટ્રેડર્સે 1 લાખ 20 હજાર આપ્યા', 120000], ['Gupta Traders ne chalis hazaar diye', 40000], ['Gupta Traders ne dedh lakh diye', 150000],
    ['ગુપ્તા ટ્રેડર્સે ચાલીસ હજાર આપ્યા', 40000], ['ગુપ્તા ટ્રેડર્સે ૪૦,૦૦૦ આપ્યા', 40000], ['ગુપ્તા ટ્રેડર્સે 40,000નો માલ', 40000]
  ])('%s → %i', (text, v) => { expect(p(text).amount).toBe(v); });
});

describe('the example sentences in every language', () => {
  const expected = ['pending', 'sale', 'remind', 'promise', 'payment'];
  for (const lang of ['gu', 'hi', 'en'] as const) {
    EXAMPLES[lang].forEach((ex, i) => it(`${lang}: ${ex}`, () => {
      const r = p(ex); expect(r.intent).toBe(expected[i]);
      if (i === 1) { expect(r.amount).toBe(40000); expect(r.days).toBe(30); expect(r.buyer.id).toBe('gt'); }
      if (i === 2) expect(r.buyer.cands.sort()).toEqual(['gs', 'gt']); // "Gupta" alone is ambiguous: ask, never guess
      if (i === 3) { expect(r.buyer.id).toBe('gt'); expect(r.date).toBe('2026-11-27'); }
      if (i === 4) { expect(r.buyer.id).toBe('gt'); expect(r.amount).toBe(20000); }
    }));
  }
});

describe('dates', () => {
  it.each([
    ['Gupta Traders said he will pay tomorrow', '2026-11-26'], ['ગુપ્તા ટ્રેડર્સે કહ્યું કાલે આપશે', '2026-11-26'], ['गुप्ता ट्रेडर्स ने कहा कल देगा', '2026-11-26'],
    ['Gupta Traders ne kaha parso dega', '2026-11-27'], ['Gupta Traders said he will pay by Monday', '2026-11-30'], ['ગુપ્તા ટ્રેડર્સે કહ્યું સોમવાર સુધી આપશે', '2026-11-30'],
    ['गुप्ता ट्रेडर्स ने कहा शुक्रवार तक देगा', '2026-11-27'], ['Gupta Traders ne kaha agle hafte dega', '2026-12-02']
  ])('%s → %s', (text, d) => { const r = p(text); expect(r.intent).toBe('promise'); expect(r.date).toBe(d); });
});

describe('buyers', () => {
  it('matches Gujarati / Devanagari speech to a Latin-named buyer by sound, even without aliases', () => {
    const bs = [{ id: 'x', name: 'Verma Textiles', lang: 'gu' as const }, { id: 'y', name: 'Joshi Agency', lang: 'gu' as const }];
    const r = parseUtterance({ text: 'વર્મા ટેક્સટાઇલ્સને યાદ કરાવો' }, { buyers: bs, today: TODAY, lang: 'gu' });
    expect(r.buyer.id).toBe('x');
    const r2 = parseUtterance({ text: 'जोशी एजेंसी को याद दिलाओ' }, { buyers: bs, today: TODAY, lang: 'hi' });
    expect(r2.buyer.id).toBe('y');
  });
  it('full name beats first word; ambiguity returns both', () => {
    expect(p('Gupta Steel ne 10,000 diye').buyer.id).toBe('gs');
    expect(p('Gupta ko yaad dilao').buyer.id).toBeNull();
  });
});

describe('yes / no / language / noise', () => {
  it.each([['હા'], ['हाँ'], ['yes'], ['sahi'], ['ho'], ['બરાબર']])('%s is yes', t => expect(p(t).yes).toBe(true));
  it('"નહીં, 45,000" is no + amount', () => { const r = p('ના, 45,000'); expect(r.no).toBe(true); expect(r.amount).toBe(45000); });
  it('detects language', () => { expect(p('આજે કોના પૈસા બાકી છે?').lang).toBe('gu'); expect(p('आज किसका पैसा बाकी है?').lang).toBe('hi'); expect(p('Who owes me money today?').lang).toBe('en'); });
  it('garbled input is not meaningful', () => { expect(p('shhh krrr kkh').meaningful).toBe(false); expect(p('').meaningful).toBe(false); });
  it('tags carry what was understood', () => {
    const r = p('ગુપ્તા ટ્રેડર્સને 40,000નો માલ આપ્યો, 30 દિવસની ઉધાર');
    expect(r.tags.map(t => t.role)).toEqual(['buyer', 'amount', 'days']);
  });
});
