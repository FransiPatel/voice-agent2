/**
 * Guided demo: the voice flow, driven through the store's public API exactly as a user would
 * (taps, and scripted sentences that go through the same parser and dialogue engine as real speech).
 */
import type { Store } from './store';
import sampleCsv from '../../samples/duenote-sample.csv?raw';

export interface DemoStep {
  title: string;
  /** what the owner does, shown in the demo panel */
  does: string;
  run(store: Store, wait: (ms: number) => Promise<void>): Promise<void>;
  /** stop after this step so the presenter can do the next part by hand */
  waitForPresenter?: boolean;
}

const pause = (wait: (ms: number) => Promise<void>, ms = 900) => wait(ms);
const idOf = (s: Store, name: string) => s.getState().data.buyers.find(b => b.name === name)?.id;

export const DEMO_STEPS: DemoStep[] = [
  {
    title: 'Import from Tally / Excel / CSV',
    does: 'Opens Import, picks samples/duenote-sample.csv. The preview shows buyers, bills and the total; “Add to current data” puts the bills in the ledger.',
    async run(s, wait) {
      s.openImport(); await pause(wait);
      await s.importFile({ name: 'duenote-sample.csv', data: sampleCsv }); await pause(wait, 2200);
      await s.importCommit('add', 'demo');
    },
  },
  {
    title: 'Record a sale by voice',
    does: '“Gupta Traders ko 40,000 ka maal diya, 30 din ka credit.” → “Haan.”',
    async run(s, wait) {
      await s.demoSay('Gupta Traders ko 40,000 ka maal diya, 30 din ka credit.'); await pause(wait, 1300);
      await s.demoSay('Haan');
    },
  },
  {
    title: 'Who owes today?',
    does: '“Aaj kiska paisa baaki hai?” DueNote reads out the three most overdue and highlights them.',
    async run(s) { await s.demoSay('Aaj kiska paisa baaki hai?'); },
  },
  {
    title: 'Reminder → WhatsApp',
    does: '“Krishna Auto Parts ko reminder bhejo.” The Hindi draft is approved. Now tap “Send on WhatsApp”: WhatsApp opens with the message ready (press Send there). It is logged as “Opened in WhatsApp”. Then press Play or Next.',
    waitForPresenter: true,
    async run(s, wait) {
      await s.demoSay('Krishna Auto Parts ko reminder bhejo.'); await pause(wait, 1500);
      s.reminderApprove();
    },
  },
  {
    title: 'Buyer replied',
    does: 'On Krishna Auto Parts’ page: “Buyer replied” → “Friday tak payment kar denge.” The confirm sheet shows Promise: Friday 27 Nov → “Haan.”',
    async run(s, wait) {
      const id = idOf(s, 'Krishna Auto Parts');
      if (!id) return;
      s.openBuyer(id); await pause(wait);
      await s.buyerReplied(id, 'Friday tak payment kar denge.', 'demo'); await pause(wait, 1500);
      await s.demoSay('Haan');
    },
  },
  {
    title: 'Part payment in Gujarati',
    does: '“Shree Packaging na 20,000 aavya.” → “Haa.” Applied to the oldest bill; ₹15,000 is still due.',
    async run(s, wait) {
      s.goHome(); await pause(wait, 400);
      await s.demoSay('Shree Packaging na 20,000 aavya.'); await pause(wait, 1300);
      await s.demoSay('Haa');
    },
  },
  {
    title: 'Next day: second broken promise',
    does: 'Taps “+1 day”. Patel Industries’ second promise breaks → Dispute ready. DueNote offers the evidence file.',
    async run(s) { await s.advanceDay('demo'); },
  },
  {
    title: 'Evidence file',
    does: '“Haan.” A printable one-page file opens: bills, payments, WhatsApp reminders and both broken promises.',
    async run(s, wait) { await s.demoSay('Haan'); await pause(wait, 2500); },
  },
  {
    title: 'Export payments for Tally',
    does: 'Downloads the recorded payments as a Tally receipt CSV, to import in Tally by hand.',
    async run(s, wait) { s.closeDispute(); await pause(wait, 400); await s.exportPayments('tally'); },
  },
];
