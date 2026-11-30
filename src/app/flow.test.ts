/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { MemoryRepository } from '../data/repository';
import { billBalance, buyerBalance, buyerStatus, homeStats, summarize, timeline, totals } from '../domain/rules';
import type { AppData } from '../domain/types';
import type { ExportFile } from '../integrations/books/types';
import type { SpeechInput, SpeechOutput } from '../voice/types';
import { Store } from './store';

const SAMPLE_CSV = readFileSync(new URL('../../samples/duenote-sample.csv', import.meta.url), 'utf-8');
const SAMPLE_XLSX = new Uint8Array(readFileSync(new URL('../../samples/tally-outstanding-sample.xlsx', import.meta.url)));

function makeStore(repo = new MemoryRepository()) {
  const spoken: string[] = [], downloads: ExportFile[] = [], opened: string[] = [];
  const speechOut: SpeechOutput = { supported: true, async speak(t) { spoken.push(t); }, cancel() {} };
  const speechIn: SpeechInput = { supported: false, start() {}, stop() {}, abort() {} };
  const store = new Store({ repo, speechIn, speechOut, openUrl: u => opened.push(u), download: f => downloads.push(f), wait: async () => {} });
  return { store, spoken, downloads, opened, repo };
}
const idOf = (s: Store, name: string) => s.getState().data.buyers.find(b => b.name === name)!.id;

/** The same balance read the way each screen reads it: hero total, buyer card, buyer timeline, evidence file. */
function expectBalancesAgree(s: Store, buyerId: string) {
  const d: AppData = s.getState().data;
  const card = summarize(d, d.buyers.find(b => b.id === buyerId)!).balance;
  const bills = d.bills.filter(b => b.buyerId === buyerId).reduce((x, b) => x + billBalance(b, d.payments), 0);
  const ev = timeline(d, buyerId);
  const fromTimeline = ev.filter(e => e.kind === 'bill').reduce((x, e) => x + e.amount!, 0) - ev.filter(e => e.kind === 'payment').reduce((x, e) => x + e.amount!, 0);
  const file = s.disputeFile(buyerId).totalDue;
  expect([card, bills, fromTimeline, file]).toEqual([buyerBalance(d, buyerId), card, card, card]);
  expect(totals(d).due).toBe(d.buyers.reduce((x, b) => x + buyerBalance(d, b.id), 0));
}

describe('guided demo flow (sample data + CSV added)', async () => {
  const { store: s, spoken, downloads, opened } = makeStore();
  await s.init();
  const st = () => s.getState();

  it('1. CSV import: preview first, nothing changes until "Add"', async () => {
    const before = st().data;
    s.openImport();
    await s.importFile({ name: 'duenote-sample.csv', data: SAMPLE_CSV });
    const p = st().importSession!.parsed!;
    expect([p.buyers, p.bills, p.total]).toEqual([8, 10, 485000]);
    expect(st().data).toBe(before);
    await s.importCommit('add');
    expect(st().toast).toBe('Imported 8 buyers, ₹4,85,000 due.');
    expect(totals(st().data).due).toBe(225000 + 485000);
    expect(st().data.bills.filter(b => b.source === 'csv')).toHaveLength(10);
    expect(st().data.buyers.find(b => b.name === 'Sharma Hardware')).toMatchObject({ phone: '919879022222', preferredLang: 'hi' });
    expect(st().changes[0].action).toBe('import');
    expect(st().screen).toBe('home');
  });

  it('2. sale needs "haan" before money is saved', async () => {
    const billsBefore = st().data.bills.length;
    await s.utter('Gupta Traders ko 40,000 ka maal diya, 30 din ka credit.', 'voice', undefined, 0.95);
    expect(st().reply!.display).toBe('Gupta Traders, ₹40,000, 30 din, due 25 December. Save karun?');
    expect(spoken.at(-1)).toBe('Gupta Traders, chalis hazaar, tees din, due 25 December. Save karun?');
    expect(st().data.bills.length).toBe(billsBefore);
    await s.utter('Haan', 'voice');
    expect(st().data.bills.at(-1)).toMatchObject({ amount: 40000, creditDays: 30, dueDate: '2026-12-25', buyerId: 'b-gupta' });
  });

  it('3. who owes: three most overdue, including imported buyers', async () => {
    await s.utter('Aaj kiska paisa baaki hai?', 'voice');
    expect(st().reply!.display).toContain('Gupta Traders, ₹1,00,000, 25 din late.');
    expect(st().reply!.display).toContain('Patel Industries, ₹85,000, 24 din late.');
    expect(st().reply!.display).toContain('Bhavani Textiles, ₹75,000, 20 din late.');
    expect(st().highlight).toEqual(['b-gupta', 'b-patel', idOf(s, 'Bhavani Textiles')]);
  });

  it('4. reminder → WhatsApp: wa.me link with the buyer number; logged as "Opened in WhatsApp"', async () => {
    await s.utter('Krishna Auto Parts ko reminder bhejo.', 'voice');
    expect(st().screen).toBe('reminder');
    const text = st().reminder!.text;
    expect(text).toContain('Krishna Auto Parts जी');
    expect(text).toContain('₹45,000');
    expect(text).toContain('— Rameshbhai Patel, Ramesh Packaging Works');
    expect(s.reminderUrl()).toBeNull(); // not before Approve
    s.reminderApprove();
    expect(s.reminderUrl()).toBe(`https://wa.me/919825066666?text=${encodeURIComponent(text)}`);
    await s.reminderWhatsApp();
    expect(opened).toEqual([`https://wa.me/919825066666?text=${encodeURIComponent(text)}`]);
    expect(st().data.reminders.at(-1)).toMatchObject({ buyerId: 'b-krishna', channel: 'whatsapp', status: 'opened', text });
    await s.reminderOpened(); // a second tap does not log twice
    expect(st().data.reminders.filter(r => r.buyerId === 'b-krishna')).toHaveLength(1);
    expect(timeline(st().data, 'b-krishna').find(e => e.kind === 'reminder')).toMatchObject({ detail: 'opened' });
  });

  it('5. buyer replied → promise intent → confirm sheet → saved with the exact words', async () => {
    s.openBuyer('b-krishna');
    await s.buyerReplied('b-krishna', 'Friday tak payment kar denge.');
    expect(st().dialog.flow).toMatchObject({ kind: 'promise', stage: 'confirm', promiseDate: '2026-11-27', via: 'reply' });
    expect(st().reply!.display).toContain('Krishna Auto Parts ne kaha: “Friday tak payment kar denge.”');
    expect(st().data.promises.filter(p => p.buyerId === 'b-krishna')).toHaveLength(0);
    await s.utter('Haan', 'voice');
    expect(st().data.promises.at(-1)).toMatchObject({ buyerId: 'b-krishna', promisedDate: '2026-11-27', followUpDate: '2026-11-28', quote: 'Friday tak payment kar denge.', via: 'reply' });
  });

  it('6. part payment in Gujarati, oldest bill first', async () => {
    await s.utter('Shree Packaging na 20,000 aavya.', 'voice');
    expect(st().reply!.display).toBe('Shree Packaging, ₹20,000 aavya. Save karu?');
    await s.utter('Haa', 'voice');
    expect(buyerBalance(st().data, 'b-shree')).toBe(15000);
    expect(st().reply!.display).toContain('₹15,000 baki che');
    expectBalancesAgree(s, 'b-shree');
  });

  it('7. +1 day breaks Patel’s second promise → dispute ready', async () => {
    await s.advanceDay();
    expect(st().data.today).toBe('2026-11-26');
    expect(buyerStatus(st().data, 'b-patel', st().data.today)).toBe('dispute-ready');
    expect(st().dialog.flow).toMatchObject({ kind: 'dispute', stage: 'confirm_dispute', buyerId: 'b-patel' });
  });

  it('8. evidence file: WhatsApp reminders and both broken promises', async () => {
    await s.utter('Haan', 'voice');
    expect(st().disputeBuyerId).toBe('b-patel');
    const f = s.disputeFile('b-patel');
    expect(f.reminders.map(r => [r.channel, r.status])).toEqual([['whatsapp', 'opened'], ['whatsapp', 'opened']]);
    expect(f.promises.map(p => p.status)).toEqual(['broken', 'broken']);
    expect(f.totalDue).toBe(85000);
    expectBalancesAgree(s, 'b-patel');
  });

  it('9. exports recorded payments for Tally', async () => {
    s.closeDispute();
    await s.exportPayments('tally');
    expect(downloads).toHaveLength(1);
    expect(downloads[0].content).toContain('Shree Packaging,20000.00,SP/2026/077');
  });
});

/** Task 3 flow after "Replace current data", once per language, typed exactly as it would be spoken. */
const LANGS = [
  {
    lang: 'Hindi (Roman)', buyer: 'Sharma Hardware', phone: '919879022222',
    who: 'Aaj kiska paisa baaki hai?', sale: 'Sharma Hardware ko 40,000 ka maal diya, 30 din ka credit.', yes: 'Haan',
    remind: 'Sharma Hardware ko reminder bhejo.', reply1: 'Kal tak payment kar denge.', pay: 'Sharma Hardware ne 20,000 diye.', reply2: 'Kal tak pakka de denge.',
  },
  {
    lang: 'Hindi (Devanagari)', buyer: 'Sharma Hardware', phone: '919879022222',
    who: 'आज किसका पैसा बाकी है?', sale: 'शर्मा हार्डवेयर को 40,000 का माल दिया, 30 दिन का क्रेडिट।', yes: 'हाँ',
    remind: 'शर्मा हार्डवेयर को रिमाइंडर भेजो।', reply1: 'कल तक पेमेंट कर देंगे।', pay: 'शर्मा हार्डवेयर ने 20,000 दिए।', reply2: 'कल तक पक्का दे देंगे।',
  },
  {
    lang: 'Gujarati (Roman)', buyer: 'Bhavani Textiles', phone: '919825012345',
    who: 'Aaje konu baki che?', sale: 'Bhavani Textiles ne 40,000 no maal aapyo, 30 divas nu udhar.', yes: 'Haa',
    remind: 'Bhavani Textiles ne reminder mokalo.', reply1: 'Kale payment kari daish.', pay: 'Bhavani Textiles na 20,000 aavya.', reply2: 'Kale chokkas aapi daish.',
  },
  {
    lang: 'Gujarati (script)', buyer: 'Bhavani Textiles', phone: '919825012345',
    who: 'આજે કોનું બાકી છે?', sale: 'ભવાની ટેક્સટાઇલ્સને 40,000નો માલ આપ્યો, 30 દિવસનું ઉધાર.', yes: 'હા',
    remind: 'ભવાની ટેક્સટાઇલ્સને રિમાઇન્ડર મોકલો.', reply1: 'કાલે પેમેન્ટ કરી દઈશ.', pay: 'ભવાની ટેક્સટાઇલ્સના 20,000 આવ્યા.', reply2: 'કાલે ચોક્કસ આપી દઈશ.',
  },
  {
    lang: 'English', buyer: 'Pinto Enterprises', phone: '919898033333',
    who: 'Who owes me money today?', sale: 'Sold goods worth 40,000 to Pinto Enterprises, 30 days credit.', yes: 'Yes',
    remind: 'Send a reminder to Pinto Enterprises.', reply1: 'We will pay tomorrow.', pay: 'Received 20,000 from Pinto Enterprises.', reply2: 'We will surely pay by tomorrow.',
  },
];

describe.each(LANGS)('Task 3 flow in $lang (Replace current data)', async L => {
  const repo = new MemoryRepository();
  const { store: s, opened } = makeStore(repo);
  await s.init();
  const st = () => s.getState();
  let id = '';
  let balance = 0;

  it('imports the sample CSV, replacing the demo data', async () => {
    s.openImport();
    await s.importFile({ name: 'duenote-sample.csv', data: SAMPLE_CSV });
    await s.importCommit('replace');
    const d = st().data;
    expect(d.buyers).toHaveLength(8);
    expect([d.payments.length, d.promises.length, d.reminders.length]).toEqual([0, 0, 0]);
    expect(totals(d).due).toBe(485000);
    id = idOf(s, L.buyer);
    balance = buyerBalance(d, id);
  });

  it('"who owes today" lists imported buyers, most overdue first', async () => {
    await s.utter(L.who, 'voice');
    expect(st().highlight).toEqual([idOf(s, 'Bhavani Textiles'), idOf(s, 'Agarwal Steel'), idOf(s, 'Pinto Enterprises')]);
  });

  it('new sale by voice, confirmed', async () => {
    await s.utter(L.sale, 'voice');
    expect(st().dialog.flow).toMatchObject({ kind: 'sale', stage: 'confirm', buyerId: id, amount: 40000, creditDays: 30 });
    await s.utter(L.yes, 'voice');
    balance += 40000;
    expect(buyerBalance(st().data, id)).toBe(balance);
  });

  it('reminder → WhatsApp with the buyer number', async () => {
    await s.utter(L.remind, 'voice');
    expect(st().screen).toBe('reminder');
    s.reminderApprove();
    await s.reminderWhatsApp();
    expect(opened.at(-1)).toMatch(new RegExp(`^https://wa\\.me/${L.phone}\\?text=`));
    expect(decodeURIComponent(opened.at(-1)!.split('?text=')[1])).toContain(L.buyer);
    expect(st().data.reminders.at(-1)).toMatchObject({ buyerId: id, status: 'opened' });
  });

  it('buyer replied → promise for tomorrow', async () => {
    await s.buyerReplied(id, L.reply1);
    expect(st().dialog.flow).toMatchObject({ kind: 'promise', stage: 'confirm', promiseDate: '2026-11-26' });
    await s.utter(L.yes, 'voice');
    expect(st().data.promises.filter(p => p.buyerId === id)).toHaveLength(1);
  });

  it('+1 day: not broken yet; +1 day: broken', async () => {
    await s.advanceDay();
    expect(st().data.today).toBe('2026-11-26');
    expect(summarize(st().data, st().data.buyers.find(b => b.id === id)!).brokenPromises).toBe(0);
    await s.advanceDay();
    expect(summarize(st().data, st().data.buyers.find(b => b.id === id)!).brokenPromises).toBe(1);
  });

  it('partial payment', async () => {
    await s.utter(L.pay, 'voice');
    expect(st().dialog.flow).toMatchObject({ kind: 'payment', stage: 'confirm', buyerId: id, amount: 20000 });
    await s.utter(L.yes, 'voice');
    balance -= 20000;
    expect(buyerBalance(st().data, id)).toBe(balance);
    expectBalancesAgree(s, id);
  });

  it('second promise breaks → dispute ready → evidence file', async () => {
    await s.buyerReplied(id, L.reply2);
    expect(st().dialog.flow).toMatchObject({ kind: 'promise', stage: 'confirm', promiseDate: '2026-11-28' });
    await s.utter(L.yes, 'voice');
    await s.advanceDay();
    await s.advanceDay();
    expect(buyerStatus(st().data, id, st().data.today)).toBe('dispute-ready');
    expect(st().dialog.flow).toMatchObject({ kind: 'dispute', buyerId: id });
    await s.utter(L.yes, 'voice');
    expect(st().disputeBuyerId).toBe(id);
    const f = s.disputeFile(id);
    expect(f.totalDue).toBe(balance);
    expect(f.promises.map(p => p.status)).toEqual(['broken', 'broken']);
    expect(f.reminders.map(r => r.status)).toEqual(['opened']);
    expect(f.payments.map(p => p.amount)).toEqual([20000]);
    expectBalancesAgree(s, id);
  });

  it('everything is the same after a reload', async () => {
    const before = st().data;
    const again = makeStore(repo).store;
    await again.init();
    const d = again.getState().data;
    expect(d).toEqual(before);
    expect(buyerBalance(d, id)).toBe(balance);
    expect(totals(d)).toEqual(totals(before));
    expect(homeStats(d)).toEqual(homeStats(before));
  });
});

describe('guided demo (DEMO_STEPS) runs end to end in English', async () => {
  const { DEMO_STEPS } = await import('./demo');
  const { store: s, spoken, opened } = makeStore();
  await s.init();
  const st = () => s.getState();
  const ENGLISH_ONLY = /^[\x20-\x7E₹“”’–—…\n]*$/; // no Devanagari / Gujarati script

  it('every step works, and every reply and the reminder are English', async () => {
    for (let i = 0; i < DEMO_STEPS.length; i++) {
      await s.nextDemo();
      // the presenter taps "Send on WhatsApp" when the demo stops for them
      if (DEMO_STEPS[i].waitForPresenter) await s.reminderWhatsApp('demo');
    }
    const pinto = idOf(s, 'Pinto Enterprises');
    expect(st().data.bills.find(b => b.buyerId === 'b-gupta' && b.amount === 40000)).toBeTruthy();
    expect(opened).toHaveLength(1);
    expect(opened[0]).toMatch(/^https:\/\/wa\.me\/919898033333\?text=Hello%20Pinto%20Enterprises/);
    expect(st().data.reminders.at(-1)).toMatchObject({ buyerId: pinto, status: 'opened', lang: 'en' });
    expect(st().data.promises.at(-1)).toMatchObject({ buyerId: pinto, promisedDate: '2026-11-27', quote: 'We will pay by Friday.', via: 'reply' });
    expect(buyerBalance(st().data, 'b-shree')).toBe(15000);
    expect(st().data.today).toBe('2026-11-26');
    expect(buyerStatus(st().data, 'b-patel', st().data.today)).toBe('dispute-ready');
    expect(st().data.reminders.at(-1)!.text).toMatch(ENGLISH_ONLY);
    for (const line of spoken) expect(line, line).toMatch(ENGLISH_ONLY);
    expect(spoken.join(' ')).not.toMatch(/\b(karun|karu|haan|baki|baaki|din)\b/i);
  });
});

describe('Examples chips (English) all work on the demo data', async () => {
  const { EXAMPLE_PHRASES } = await import('./i18n');
  it.each(EXAMPLE_PHRASES)('%s', async phrase => {
    const { store: s } = makeStore(); await s.init();
    await s.utter(phrase, 'typed', undefined, 1);
    const st = s.getState();
    const acted = st.screen === 'reminder' || st.dialog.flow?.stage === 'confirm' || st.highlight.length > 0;
    expect(acted, st.reply?.display).toBe(true);
    expect(st.reply!.display).toMatch(/^[\x20-\x7E₹“”’–—…]*$/);
  });
});

describe('reminders', () => {
  it('Cancel logs the reminder as cancelled (and nothing is opened)', async () => {
    const { store: s, opened } = makeStore(); await s.init();
    s.openReminder('b-gupta');
    await s.reminderCancel();
    expect(s.getState().data.reminders.at(-1)).toMatchObject({ buyerId: 'b-gupta', status: 'cancelled' });
    expect(opened).toEqual([]);
    expect(s.getState().screen).toBe('home');
  });

  it('no phone → wa.me without a number; message has the promised date and UPI ID', async () => {
    const { store: s } = makeStore(); await s.init();
    s.setBusiness({ upiId: 'ramesh@okaxis' });
    expect(s.setBuyerPhone('b-patel', '')).toBe(true);
    s.openReminder('b-patel');
    const text = s.getState().reminder!.text;
    expect(text).toContain('25 નવેમ્બર 2026'); // Patel's latest promise (Wed 25 Nov)
    expect(text).toContain('UPI થી મોકલી શકો: ramesh@okaxis');
    s.reminderApprove();
    expect(s.reminderUrl()).toMatch(/^https:\/\/wa\.me\/\?text=/);
  });

  it('English reminder without UPI says nothing about UPI', async () => {
    const { store: s } = makeStore(); await s.init();
    s.openReminder('b-mehta'); // nothing due → no reminder
    expect(s.getState().reminder).toBeUndefined();
    await s.utter('Gupta Traders ko 10,000 ka maal diya 15 din', 'typed'); await s.confirm();
    s.setBuyerLang('b-gupta', 'en');
    s.openReminder('b-gupta');
    const text = s.getState().reminder!.text;
    expect(text).toMatch(/^Hello Gupta Traders,/);
    expect(text).toContain('You had mentioned you would pay by 18 Nov 2026.');
    expect(text).not.toContain('UPI');
  });
});

describe('buyer phone', () => {
  it('validates Indian mobiles and stores them normalised', async () => {
    const { store: s } = makeStore(); await s.init();
    expect(s.setBuyerPhone('b-gupta', '12345')).toBe(false);
    expect(s.getState().data.buyers.find(b => b.id === 'b-gupta')!.phone).toBe('919879033333');
    expect(s.setBuyerPhone('b-gupta', '+91 99090 12345')).toBe(true);
    expect(s.getState().data.buyers.find(b => b.id === 'b-gupta')!.phone).toBe('919909012345');
  });

  it('new buyer by voice can be given a phone; an invalid one is refused', async () => {
    const { store: s } = makeStore(); await s.init();
    await s.utter('Verma Traders ko 50 hazaar ka maal diya 15 din', 'voice');
    expect(s.getState().reply!.display).toBe('Verma Traders naya buyer hai. Add karun?');
    expect(await s.answerNewBuyer(true, '1234')).toBe(false);
    expect(s.getState().dialog.flow?.stage).toBe('confirm_new_buyer');
    expect(await s.answerNewBuyer(true, '98250 77777')).toBe(true);
    await s.confirm();
    expect(s.getState().data.buyers.find(b => b.name === 'Verma Traders')).toMatchObject({ phone: '919825077777' });
  });
});

describe('import', () => {
  it('Tally .xlsx sample: preview, then add merges into existing buyers by name', async () => {
    const { store: s } = makeStore(); await s.init();
    await s.importFile({ name: 'tally-outstanding-sample.xlsx', data: SAMPLE_XLSX });
    const ses = s.getState().importSession!;
    expect([ses.parsed!.buyers, ses.parsed!.bills, ses.parsed!.total]).toEqual([6, 7, 376750]);
    await s.importCommit('add');
    expect(buyerBalance(s.getState().data, 'b-krishna')).toBe(45000 + 60000);
    expect(s.getState().toast).toBe('Imported 6 buyers, ₹3,76,750 due.');
    expect(s.getState().data.bills.filter(b => b.source === 'excel')).toHaveLength(7);
  });

  it('adding the same file twice skips bills already imported', async () => {
    const { store: s } = makeStore(); await s.init();
    await s.importFile({ name: 'duenote-sample.csv', data: SAMPLE_CSV }); await s.importCommit('add');
    await s.importFile({ name: 'duenote-sample.csv', data: SAMPLE_CSV });
    expect(s.getState().importSession!.duplicates).toBe(10);
    await s.importCommit('add');
    expect(s.getState().importSession!.error).toContain('already in DueNote');
    expect(totals(s.getState().data).due).toBe(225000 + 485000);
  });

  it('a file without the required columns shows an error and changes nothing', async () => {
    const { store: s } = makeStore(); await s.init();
    const before = s.getState().data;
    await s.importFile({ name: 'x.csv', data: 'foo,bar\n1,2\n' });
    expect(s.getState().importSession).toMatchObject({ step: 'source' });
    expect(s.getState().importSession!.error).toContain('buyer_name');
    expect(s.getState().data).toBe(before);
  });

  it('cancel leaves data untouched', async () => {
    const { store: s } = makeStore(); await s.init();
    const before = s.getState().data;
    await s.importFile({ name: 'duenote-sample.csv', data: SAMPLE_CSV });
    s.goHome();
    expect(s.getState().data).toBe(before);
  });
});

describe('data saved by older builds is migrated on load', () => {
  it('keeps only WhatsApp reminders (as "opened"), fixes unknown promise sources', async () => {
    const repo = new MemoryRepository();
    const legacy = { ...makeStore().store.getState().data } as AppData;
    (legacy as unknown as { reminders: object[] }).reminders = [
      { id: 'r1', buyerId: 'b-patel', date: '2026-11-04', lang: 'gu', channel: 'whatsapp', simulated: true, text: 'a' },
      { id: 'r2', buyerId: 'b-patel', date: '2026-11-17', lang: 'gu', channel: 'call', simulated: true, reply: 'x', text: 'b' },
    ];
    legacy.promises = [{ ...legacy.promises[0], via: 'call' as never }];
    await repo.save(legacy);
    const { store: s } = makeStore(repo); await s.init();
    expect(s.getState().data.reminders).toEqual([{ id: 'r1', buyerId: 'b-patel', date: '2026-11-04', lang: 'gu', channel: 'whatsapp', status: 'opened', text: 'a' }]);
    expect(s.getState().data.promises[0].via).toBe('reply');
  });
});

describe('safety and noise handling', () => {
  it('undo removes the last save', async () => {
    const { store: s } = makeStore(); await s.init();
    const n = s.getState().data.bills.length;
    await s.utter('Gupta Traders ko 10,000 ka maal diya 15 din', 'typed');
    await s.confirm();
    expect(s.getState().data.bills).toHaveLength(n + 1);
    await s.undo();
    expect(s.getState().data.bills).toHaveLength(n);
    expect(s.getState().changes[0].action).toBe('undo');
  });

  it('noise twice → offers buttons', async () => {
    const { store: s } = makeStore(); await s.init();
    await s.utter('shhh krrr', 'voice', undefined, 0.3);
    expect(s.getState().reply!.display).toBe("It's a bit noisy — please say that once more.");
    await s.dispatch({ type: 'silence' });
    expect(s.getState().dialog.fallback).toBe(true);
  });

  it('missing detail: asks only for credit days', async () => {
    const { store: s } = makeStore(); await s.init();
    await s.utter('Gupta Traders ko 25 hazaar ka maal diya', 'voice');
    expect(s.getState().reply!.display).toBe('Kitne din ka credit?');
    await s.utter('tees', 'voice');
    expect(s.getState().dialog.flow).toMatchObject({ stage: 'confirm', creditDays: 30, amount: 25000 });
  });

  it('similar-sounding amounts: asks which', async () => {
    const { store: s } = makeStore(); await s.init();
    await s.utter('Gupta Traders ko 14,000 ka maal diya 30 din', 'voice', [
      { text: 'Gupta Traders ko 14,000 ka maal diya 30 din', confidence: 0.6 }, { text: 'Gupta Traders ko 40,000 ka maal diya 30 din', confidence: 0.55 }], 0.6);
    expect(s.getState().reply!.display).toBe('₹14,000 ya ₹40,000?');
    await s.utter('chalis', 'voice');
    expect(s.getState().dialog.flow).toMatchObject({ stage: 'confirm', amount: 40000 });
  });

  it('over 10× usual bill: confirm twice', async () => {
    const { store: s } = makeStore(); await s.init();
    const n = s.getState().data.bills.length;
    await s.utter('Patel Industries ko 10 lakh ka maal diya 30 din', 'typed');
    await s.confirm();
    expect(s.getState().dialog.flow?.stage).toBe('confirm_big');
    expect(s.getState().data.bills).toHaveLength(n);
    await s.confirm();
    expect(s.getState().data.bills).toHaveLength(n + 1);
  });

  it('two matches: asks which, then picks by name', async () => {
    const { store: s } = makeStore(); await s.init();
    await s.importFile({ name: 'p.csv', data: 'buyer_name,amount_due\nPatel Brothers,"18,500"\n' }); await s.importCommit('add');
    await s.utter('Patel ko 5,000 ka maal diya 7 din', 'voice');
    expect(s.getState().reply!.display).toBe('Patel Industries ya Patel Brothers?');
    await s.utter('Patel Brothers', 'voice');
    expect(s.getState().dialog.flow).toMatchObject({ stage: 'confirm', buyerId: idOf(s, 'Patel Brothers') });
  });

  it('everything works by tapping', async () => {
    const { store: s } = makeStore(); await s.init();
    await s.start('sale');
    await s.pickBuyer('b-gupta');
    await s.pickAmount(12000);
    await s.pickDays(15);
    expect(s.getState().dialog.flow?.stage).toBe('confirm');
    await s.confirm();
    expect(s.getState().data.bills.at(-1)).toMatchObject({ amount: 12000, creditDays: 15 });
  });
});
