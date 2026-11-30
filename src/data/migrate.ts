import { normaliseIndianMobile } from '../domain/phone';
import type { AppData, PaymentPromise, Reminder } from '../domain/types';

const PROMISE_VIA: PaymentPromise['via'][] = ['voice', 'reply', 'manual', 'seed'];

/**
 * Brings data saved by older builds up to date, so a browser that already has DueNote data keeps working:
 *  - only WhatsApp reminders are kept (older builds had another, removed channel); each gets a status
 *    ("opened" unless it says "cancelled") and unknown fields are dropped
 *  - a promise with an unknown source is treated as entered from the buyer's reply
 *  - buyer phones are normalised to 91XXXXXXXXXX (invalid ones are cleared)
 */
export function migrate(input: AppData): AppData {
  const d = structuredClone(input);
  d.reminders = (d.reminders as unknown as (Record<string, unknown> & Omit<Reminder, 'channel' | 'status'>)[])
    .filter(r => r.channel === 'whatsapp')
    .map(r => ({ id: r.id, buyerId: r.buyerId, date: r.date, lang: r.lang, text: r.text, channel: 'whatsapp' as const, status: r.status === 'cancelled' ? 'cancelled' as const : 'opened' as const }));
  d.promises = d.promises.map(p => (PROMISE_VIA.includes(p.via) ? p : { ...p, via: 'reply' as const }));
  for (const b of d.buyers) {
    if (b.phone === undefined) continue;
    const n = normaliseIndianMobile(b.phone);
    if (n) b.phone = n; else delete b.phone;
  }
  return d;
}
