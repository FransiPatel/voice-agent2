import { describe, expect, it } from 'vitest';
import { MemoryRepository } from '../data/repository';
import { buyerBalance, buyerStatus } from '../domain/rules';
import { SAMPLE_FILES } from '../integrations/samples';
import type { ExportFile } from '../integrations/books/types';
import type { SpeechInput, SpeechOutput } from '../voice/types';
import { Store } from './store';

function makeStore(repo = new MemoryRepository()) {
  const spoken: string[] = [], downloads: ExportFile[] = [], opened: string[] = [];
  const speechOut: SpeechOutput = { supported: true, async speak(t) { spoken.push(t); }, cancel() {} };
  const speechIn: SpeechInput = { supported: false, start() {}, stop() {}, abort() {} };
  const store = new Store({ repo, speechIn, speechOut, openUrl: u => opened.push(u), download: f => downloads.push(f), wait: async () => {} });
  return { store, spoken, downloads, opened, repo };
}
const idOf = (s: Store, name: string) => s.getState().data.buyers.find(b => b.name === name)!.id;

describe('the 9-step voice flow', async () => {
  const { store: s, spoken, downloads } = makeStore();
  await s.init();
  const st = () => s.getState();

  it('1. imports Tally bills, flags the duplicate, tags "From Tally"', async () => {
    s.openImport();
    s.importFile('tally', SAMPLE_FILES.tally);
    const rows = st().importSession!.rows!;
    expect(rows.map(r => [r.bill.buyerName, r.status])).toEqual([['Krishna Auto Parts', 'new'], ['Shree Packaging', 'new'], ['Patel Industries', 'duplicate']]);
    await s.importCommit();
    const d = st().data;
    expect(d.bills.filter(b => b.source === 'tally').map(b => b.billNo)).toEqual(['TI/2026/0412', 'TI/2026/0431']);
    expect(st().changes[0].action).toBe('import');
  });

  it('2. sale needs "haan" before money is saved', async () => {
    const billsBefore = st().data.bills.length;
    await s.utter('Gupta Traders ko 40,000 ka maal diya, 30 din ka credit.', 'voice', undefined, 0.95);
    expect(st().reply!.display).toBe('Gupta Traders, ₹40,000, 30 din, due 25 December. Save karun?');
    expect(spoken.at(-1)).toBe('Gupta Traders, chalis hazaar, tees din, due 25 December. Save karun?');
    expect(st().data.bills.length).toBe(billsBefore);
    await s.utter('Haan', 'voice');
    const bill = st().data.bills.at(-1)!;
    expect(bill).toMatchObject({ amount: 40000, creditDays: 30, dueDate: '2026-12-25', buyerId: idOf(s, 'Gupta Traders') });
    expect(st().undo).not.toBeNull();
  });

  it('3. who owes: three most overdue, highlighted', async () => {
    await s.utter('Aaj kiska paisa baaki hai?', 'voice');
    // seed: Gupta 25 days late (₹60,000 + the ₹40,000 sale = ₹1,00,000), Patel 24, Shree 10 (₹35,000 + imported ₹42,000); Krishna is 9th-day late and comes fourth
    expect(st().reply!.display).toContain('Gupta Traders, ₹1,00,000, 25 din late.');
    expect(st().reply!.display).toContain('Patel Industries, ₹85,000, 24 din late.');
    expect(st().reply!.display).toContain('Shree Packaging, ₹77,000, 10 din late.');
    expect(st().highlight).toEqual(['b-gupta', 'b-patel', 'b-shree']);
  });

  it('4. reminder: Hindi draft with amount and bill date; simulated call reply becomes a promise to confirm', async () => {
    await s.utter('Krishna Auto Parts ko reminder bhejo.', 'voice');
    expect(st().screen).toBe('reminder');
    const text = st().reminder!.text;
    expect(text).toContain('₹1,05,000'); // seed ₹45,000 + imported ₹60,000
    expect(text).toContain('17 अक्टूबर 2026');
    expect(text).toContain('TI/2026/0412');
    s.reminderApprove();
    await s.reminderCall();
    const rem = st().data.reminders.at(-1)!;
    expect(rem).toMatchObject({ channel: 'call', simulated: true, reply: 'Friday tak payment kar denge.' });
    expect(st().dialog.flow).toMatchObject({ kind: 'promise', stage: 'confirm', promiseDate: '2026-11-27' });
    expect(st().reply!.display).toContain('Promise: Friday 27 Nov. Confirm karun?');
  });

  it('5. "haan" saves the promise with the exact quote; follow-up Saturday', async () => {
    await s.utter('Haan', 'voice');
    const p = st().data.promises.at(-1)!;
    expect(p).toMatchObject({ buyerId: idOf(s, 'Krishna Auto Parts'), promisedDate: '2026-11-27', followUpDate: '2026-11-28', quote: 'Friday tak payment kar denge.', via: 'call' });
  });

  it('6. Gujarati payment, oldest bill first, marked Paid, reply in Gujarati', async () => {
    await s.utter('Shree Packaging na 42,000 aavya.', 'voice');
    expect(st().reply!.display).toBe('Shree Packaging, ₹42,000 aavya. Save karu?');
    await s.utter('Haa', 'voice');
    const id = idOf(s, 'Shree Packaging');
    // ₹42,000 clears the seed bill (₹35,000, 10 days late) and ₹7,000 of the imported one → ₹35,000 left, no longer late
    expect(buyerBalance(st().data, id)).toBe(35000);
    expect(buyerStatus(st().data, id, st().data.today)).toBe('due');
    expect(st().data.payments.at(-1)!.allocations.map(a => a.amount)).toEqual([35000, 7000]);
    expect(st().reply!.display).toContain('₹35,000 baki che');
  });

  it('7. +1 day breaks Patel’s second promise → dispute ready, DueNote offers the file', async () => {
    await s.advanceDay();
    expect(st().data.today).toBe('2026-11-26');
    expect(buyerStatus(st().data, 'b-patel', st().data.today)).toBe('dispute-ready');
    expect(st().dialog.flow).toMatchObject({ kind: 'dispute', stage: 'confirm_dispute', buyerId: 'b-patel' });
    expect(st().reply!.display).toMatch(/Patel Industries e be vaar vaydo todyo\. Dispute file banavu\?/);
  });

  it('8. yes opens the dispute file with quotes and statuses', async () => {
    await s.utter('Haan', 'voice');
    expect(st().disputeBuyerId).toBe('b-patel');
    const f = s.disputeFile('b-patel');
    expect(f.promises.map(p => [p.status, p.quote.length > 0])).toEqual([['broken', true], ['broken', true]]);
    expect(f.totalDue).toBe(85000);
    expect(f.daysOverdue).toBe(25);
  });

  it('9. exports recorded payments for Tally', async () => {
    s.closeDispute();
    await s.exportPayments('tally');
    expect(downloads).toHaveLength(1);
    expect(downloads[0].content).toContain('Shree Packaging,42000.00,SP/2026/077 / TI/2026/0431');
    expect(downloads[0].content).not.toContain('Mehta');
    expect(downloads[0].content).not.toContain('Shah');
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

  it('missing detail: asks only for credit days; keypad after two failures', async () => {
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

  it('unknown buyer: "Naya buyer add karun?"', async () => {
    const { store: s } = makeStore(); await s.init();
    await s.utter('Verma Traders ko 50 hazaar ka maal diya 15 din', 'voice');
    expect(s.getState().reply!.display).toBe('Verma Traders naya buyer hai. Add karun?');
    await s.utter('haan', 'voice');
    await s.utter('haan', 'voice');
    expect(s.getState().data.buyers.map(b => b.name)).toContain('Verma Traders');
  });

  it('two matches: asks which, then picks by name', async () => {
    const { store: s } = makeStore(); await s.init();
    s.importFile('vyapar', SAMPLE_FILES.vyapar); await s.importCommit();
    await s.utter('Patel ko 5,000 ka maal diya 7 din', 'voice');
    expect(s.getState().reply!.display).toBe('Patel Industries ya Patel Brothers?');
    await s.utter('Patel Brothers', 'voice');
    expect(s.getState().dialog.flow).toMatchObject({ stage: 'confirm', buyerId: idOf(s, 'Patel Brothers') });
  });

  it('data survives reload', async () => {
    const repo = new MemoryRepository();
    const a = makeStore(repo); await a.store.init();
    const n = a.store.getState().data.bills.length;
    await a.store.utter('Gupta Traders ko 10,000 ka maal diya 15 din', 'typed'); await a.store.confirm();
    const b = makeStore(repo); await b.store.init();
    expect(b.store.getState().data.bills).toHaveLength(n + 1);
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
