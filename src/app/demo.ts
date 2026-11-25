/**
 * Guided demo: the 9 steps of the voice flow, driven through the store's public API exactly as a user would
 * (taps, and simulated speech that goes through the same parser and dialogue engine as real speech).
 */
import type { Store } from './store';
import { SAMPLE_FILES } from '../integrations/samples';

export interface DemoStep {
  title: string;
  /** what the owner does, shown in the demo panel */
  does: string;
  run(store: Store, wait: (ms: number) => Promise<void>): Promise<void>;
}

const pause = (wait: (ms: number) => Promise<void>, ms = 900) => wait(ms);

export const DEMO_STEPS: DemoStep[] = [
  {
    title: 'Import bills from Tally',
    does: 'Taps Import → Tally → sample file. Preview flags the duplicate bill, then adds the rest tagged “From Tally”.',
    async run(s, wait) {
      s.openImport(); await pause(wait);
      s.importFile('tally', SAMPLE_FILES.tally); await pause(wait, 2200);
      await s.importCommit('demo');
    },
  },
  {
    title: 'Record a sale by voice',
    does: '“Gupta Traders ko 40,000 ka maal diya, 30 din ka credit.” → “Haan.”',
    async run(s, wait) {
      await s.simulateSpeech('Gupta Traders ko 40,000 ka maal diya, 30 din ka credit.'); await pause(wait, 1300);
      await s.simulateSpeech('Haan');
    },
  },
  {
    title: 'Who owes today?',
    does: '“Aaj kiska paisa baaki hai?” DueNote reads out the three most overdue and highlights them.',
    async run(s) { await s.simulateSpeech('Aaj kiska paisa baaki hai?'); },
  },
  {
    title: 'Reminder → simulated call',
    does: '“Krishna Auto Parts ko reminder bhejo.” Approve the Hindi draft, then place a simulated call. The buyer replies “Friday tak payment kar denge.”',
    async run(s, wait) {
      await s.simulateSpeech('Krishna Auto Parts ko reminder bhejo.'); await pause(wait, 1500);
      s.reminderApprove(); await pause(wait, 1200);
      await s.reminderCall();
    },
  },
  {
    title: 'Confirm the promise',
    does: 'DueNote asks “Promise: Friday 27 Nov. Confirm?” → “Haan.” Saved with the buyer’s exact words; follow-up Saturday.',
    async run(s) { await s.simulateSpeech('Haan'); },
  },
  {
    title: 'Payment in Gujarati',
    does: '“Shree Packaging na 42,000 aavya.” → “Haa.” Applied to the oldest bills first; ₹35,000 is still due.',
    async run(s, wait) {
      await s.simulateSpeech('Shree Packaging na 42,000 aavya.'); await pause(wait, 1300);
      await s.simulateSpeech('Haa');
    },
  },
  {
    title: 'Next day: promise broken',
    does: 'Taps “+1 day”. Patel Industries’ second promise breaks → Dispute ready. DueNote offers a dispute file.',
    async run(s) { await s.advanceDay('demo'); },
  },
  {
    title: 'Dispute file',
    does: '“Haan.” A printable one-page file opens.',
    async run(s, wait) { await s.simulateSpeech('Haan'); await pause(wait, 2500); },
  },
  {
    title: 'Export payments for Tally',
    does: 'Downloads the recorded payments as a Tally receipt CSV.',
    async run(s, wait) { s.closeDispute(); await pause(wait, 400); await s.exportPayments('tally'); },
  },
];
