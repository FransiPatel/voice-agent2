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
    does: '“Sold goods worth 40,000 to Gupta Traders, 30 days credit.” → “Yes.”',
    async run(s, wait) {
      await s.demoSay('Sold goods worth 40,000 to Gupta Traders, 30 days credit.'); await pause(wait, 1300);
      await s.demoSay('Yes');
    },
  },
  {
    title: 'Who owes today?',
    does: '“Who owes me money today?” DueNote reads out the three most overdue and highlights them.',
    async run(s) { await s.demoSay('Who owes me money today?'); },
  },
  {
    title: 'Reminder → WhatsApp',
    does: '“Send a reminder to Pinto Enterprises.” The English draft is approved. Now tap “Send on WhatsApp”: WhatsApp opens with the message ready (press Send there). It is logged as “Opened in WhatsApp”. Then press Play or Next.',
    waitForPresenter: true,
    async run(s, wait) {
      await s.demoSay('Send a reminder to Pinto Enterprises.'); await pause(wait, 1500);
      s.reminderApprove();
    },
  },
  {
    title: 'Buyer replied',
    does: 'On Pinto Enterprises’ page: “Buyer replied” → “We will pay by Friday.” The confirm sheet shows Promise: Friday 27 Nov → “Yes.”',
    async run(s, wait) {
      const id = idOf(s, 'Pinto Enterprises');
      if (!id) return;
      s.openBuyer(id); await pause(wait);
      await s.buyerReplied(id, 'We will pay by Friday.', 'demo'); await pause(wait, 1500);
      await s.demoSay('Yes');
    },
  },
  {
    title: 'Part payment',
    does: '“Received 20,000 from Shree Packaging.” → “Yes.” Applied to the oldest bill; ₹15,000 is still due.',
    async run(s, wait) {
      s.goHome(); await pause(wait, 400);
      await s.demoSay('Received 20,000 from Shree Packaging.'); await pause(wait, 1300);
      await s.demoSay('Yes');
    },
  },
  {
    title: 'Next day: second broken promise',
    does: 'Taps “+1 day”. Patel Industries’ second promise breaks → Dispute ready. DueNote offers the evidence file.',
    async run(s) { await s.advanceDay('demo'); },
  },
  {
    title: 'Evidence file',
    does: '“Yes.” A printable one-page file opens: bills, payments, WhatsApp reminders and both broken promises.',
    async run(s, wait) { await s.demoSay('Yes'); await pause(wait, 2500); },
  },
  {
    title: 'Export payments for Tally',
    does: 'Downloads the recorded payments as a Tally receipt CSV, to import in Tally by hand.',
    async run(s, wait) { s.closeDispute(); await pause(wait, 400); await s.exportPayments('tally'); },
  },
];
