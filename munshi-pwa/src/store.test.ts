import { beforeEach, describe, expect, it } from 'vitest';
import { Store, nextFriday } from './store';
import { addDays, todayISO } from './lib/dates';
import { balanceOf, brokenCount, openPromise, settlePromises, totals, owingViews, urgentItem } from './domain/rules';
import { sampleData } from './domain/seed';

let s: Store;
const bal = (id: string) => balanceOf(s.data, id);
beforeEach(() => { s = new Store(); s.useSample(); });
const last = () => s.getState().messages.filter(m => m.who === 'm').at(-1)!;

describe('sample data and totals', () => {
  it('matches the brief: ₹1,85,000, 3 buyers late, nothing else owed', () => {
    const t = totals(s.data, todayISO());
    expect(t.total).toBe(185000); expect(t.lateBuyers).toBe(3); expect(t.late).toBe(140000); expect(t.week).toBe(45000); expect(t.promisesToday).toBe(1);
    expect(bal('gt')).toBe(60000); expect(bal('pa')).toBe(45000); expect(bal('mp')).toBe(35000); expect(bal('gs')).toBe(45000); expect(bal('sp')).toBe(0); expect(bal('sh')).toBe(0);
    expect(brokenCount(s.data, 'gt')).toBe(1); expect(brokenCount(s.data, 'pa')).toBe(2);
    expect(s.data.reminders.filter(r => r.buyerId === 'pa').length).toBe(3);
  });
  it('most urgent item: Patel has 2 broken promises → evidence file', () => { expect(urgentItem(s.data, todayISO())).toMatchObject({ kind: 'dispute', id: 'pa', n: 2 }); });
  it('owing buyers are sorted most late first', () => { expect(owingViews(s.data, todayISO()).map(v => v.buyer.id)).toEqual(['gt', 'pa', 'mp', 'gs']); });
});

describe('1. new sale', () => {
  it('never saves before an explicit yes; defaults to 30 days; undo restores', async () => {
    await s.send('ગુપ્તા ટ્રેડર્સને 40,000નો માલ આપ્યો');
    expect(s.getState().flow?.awaiting).toBe('confirm'); expect(s.getState().flow?.days).toBe(30); expect(bal('gt')).toBe(60000);
    await s.send('હા');
    expect(bal('gt')).toBe(100000); expect(s.getState().flow).toBeNull(); expect(s.getState().toast).not.toBeNull();
    const bill = s.data.bills.at(-1)!; expect(bill.due).toBe(addDays(todayISO(), 30));
    s.undo(); expect(bal('gt')).toBe(60000);
  });
  it('"ના, 45,000" corrects the amount and asks again', async () => {
    await s.send('Gupta Traders ne 40,000 diye'); await s.send('ના, 45,000');
    expect(s.getState().flow).toMatchObject({ awaiting: 'confirm', amount: 45000 }); expect(bal('gt')).toBe(60000);
  });
  it('more than 10× the usual bill needs a second confirmation', async () => {
    await s.send('Sold 5 lakh to Gupta Traders, 30 days credit'); await s.send('yes');
    expect(bal('gt')).toBe(60000); expect(s.getState().flow?.extraAsked).toBe(true);
    await s.send('yes'); expect(bal('gt')).toBe(560000);
  });
  it('tap form path ends in the same confirmation', async () => {
    await s.startFlow('sale', null, { buyerId: 'gs', amount: 10000, days: 15 });
    expect(s.getState().flow).toMatchObject({ awaiting: 'confirm', days: 15 }); await s.tapYes(); expect(bal('gs')).toBe(55000);
  });
});

describe('2. who owes', () => {
  it('top 3 late buyers, oldest first', async () => {
    await s.send('આજે કોના પૈસા બાકી છે?');
    const m = last(); expect(m.card).toMatchObject({ t: 'top3', ids: ['gt', 'pa', 'mp'] });
  });
});

describe('3. reminder', () => {
  it('ambiguous name → asks, never guesses; then shows the reminder in the buyer language with UPI', async () => {
    s.updateSettings({ upi: 'ramesh@upi' });
    await s.send('ગુપ્તાને યાદ કરાવો');
    expect(s.getState().flow).toMatchObject({ awaiting: 'ambig', cands: expect.arrayContaining(['gt', 'gs']) });
    await s.answer('buyer', 'gt');
    const c = last().card as any; expect(c.t).toBe('reminder'); expect(c.lang).toBe('hi'); expect(c.text).toContain('₹60,000'); expect(c.text).toContain('ramesh@upi'); expect(c.text).toContain('25');
  });
  it('a buyer with nothing due gets no reminder', async () => { await s.send('Shah Packaging ko yaad dilao'); expect(last().card).toBeUndefined(); });
});

describe('4. promise', () => {
  it('"Friday" → next Friday, saved after yes; replaces the old open promise', async () => {
    await s.send('ગુપ્તા ટ્રેડર્સે કહ્યું શુક્રવાર સુધી આપશે');
    expect(s.getState().flow).toMatchObject({ awaiting: 'confirm', date: nextFriday(todayISO()) });
    await s.send('હા'); expect(openPromise(s.data, 'gt')?.promisedDate).toBe(nextFriday(todayISO()));
  });
  it('no date said → asks for it', async () => { await s.send('Gupta Traders ne kaha dega'); expect(s.getState().flow?.awaiting).toBe('date'); await s.answer('date', addDays(todayISO(), 1)); expect(s.getState().flow?.awaiting).toBe('confirm'); });
  it('a promise whose date passes with money still due becomes broken (kept if paid)', () => {
    const tomorrow = addDays(todayISO(), 1);
    const d = settlePromises(s.data, tomorrow); expect(brokenCount(d, 'mp')).toBe(1);
    const paid = sampleData(todayISO()); paid.bills.find(b => b.id === 'i6')!.paid = 35000;
    expect(settlePromises(paid, tomorrow).promises.find(p => p.id === 'r4')!.status).toBe('kept');
  });
});

describe('5. payment', () => {
  it('reduces the balance, oldest bill first', async () => {
    await s.send('Gupta Traders paid 20,000'); await s.send('yes');
    expect(bal('gt')).toBe(40000); expect(s.data.bills.find(b => b.no === 'GT-118')!.paid).toBe(20000); expect(s.data.payments.at(-1)!.applied).toEqual(['GT-118']);
  });
  it('warns when more than the balance', async () => {
    await s.send('Mehta Plastics ne 50,000 diye'); expect(s.needsExtra(s.getState().flow!)).toBe('over');
    await s.send('haan'); expect(bal('mp')).toBe(35000); expect(s.getState().flow?.extraAsked).toBe(true);
  });
});

describe('6. evidence file', () => {
  it('opens after 2 broken promises, not before', async () => {
    await s.send('Patel Auto Parts ka dispute file banao'); expect(s.getState().evidenceFor).toBe('pa');
    s.closeEvidence(); await s.send('Gupta Traders ka dispute file banao'); expect(s.getState().evidenceFor).toBeNull();
  });
});

describe('missing fields and noise', () => {
  it('asks only for the missing field; after two failed tries the keyboard opens', async () => {
    await s.send('ગુપ્તા ટ્રેડર્સને માલ આપ્યો');
    expect(s.getState().flow?.awaiting).toBe('amount');
    await s.send('shhh krrr', { via: 'voice', confidence: 0.2 }); expect(s.getState().flow?.fails).toBe(1);
    await s.send('', { via: 'voice', confidence: 0 }); expect(s.getState().flow?.fails).toBe(2); expect(s.getState().typing).toBe(true);
    await s.send('50 હજાર'); expect(s.getState().flow).toMatchObject({ awaiting: 'confirm', amount: 50000 });
  });
  it('replies in the language that was spoken', async () => {
    await s.send('Who owes me money today?'); expect(s.getState().replyLang).toBe('en');
    await s.send('આજે કોના પૈસા બાકી છે?'); expect(s.getState().replyLang).toBe('gu');
  });
  it('new buyer can be added while Munshi waits for a buyer', async () => {
    await s.send('40,000 નો માલ આપ્યો'); expect(s.getState().flow?.awaiting).toBe('buyer');
    await s.answerNewBuyer('Joshi Agency', '98250 12345'); expect(s.data.buyers.at(-1)!.name).toBe('Joshi Agency'); expect(s.getState().flow?.awaiting).toBe('confirm');
  });
});
