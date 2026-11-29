import { normaliseIndianMobile } from '../domain/phone';
import type { AppData, Reminder } from '../domain/types';

/** Shape of reminders saved by older builds (they also had a simulated "call" channel). */
type LegacyReminder = Omit<Reminder, 'channel' | 'status'> & { channel: string; status?: string; simulated?: boolean; reply?: string };

/**
 * Brings data saved by older builds up to date, so a browser that already has DueNote data keeps working:
 *  - reminders from the removed simulated-call channel are dropped (no call was ever placed);
 *    WhatsApp reminders get a status ("opened" unless it says "cancelled")
 *  - promises recorded "via call" are marked as entered from the buyer's reply
 *  - buyer phones are normalised to 91XXXXXXXXXX (invalid ones are cleared)
 */
export function migrate(input: AppData): AppData {
  const d = structuredClone(input);
  d.reminders = (d.reminders as unknown as LegacyReminder[])
    .filter(r => r.channel === 'whatsapp')
    .map(r => ({ id: r.id, buyerId: r.buyerId, date: r.date, lang: r.lang, text: r.text, channel: 'whatsapp' as const, status: r.status === 'cancelled' ? 'cancelled' as const : 'opened' as const }));
  d.promises = d.promises.map(p => ((p.via as string) === 'call' ? { ...p, via: 'reply' as const } : p));
  for (const b of d.buyers) {
    if (b.phone === undefined) continue;
    const n = normaliseIndianMobile(b.phone);
    if (n) b.phone = n; else delete b.phone;
  }
  return d;
}
