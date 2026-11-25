import type { Lang, ReminderChannelId } from '../../domain/types';
import type { SpeechOutput } from '../../voice/types';

export interface ReminderMessage {
  buyerName: string;
  /** digits only, with country code (e.g. 919825011111) */
  phone?: string;
  text: string;
  lang: Lang;
}

export type CallEvent =
  | { type: 'dialing' }
  | { type: 'connected' }
  | { type: 'speaking'; text: string }
  | { type: 'reply'; text: string }
  | { type: 'ended' };

export interface ChannelResult {
  status: 'opened' | 'answered' | 'failed';
  /** wa.me link that was opened */
  url?: string;
  /** what the buyer said back (calls only) */
  reply?: string;
}

/** A way to deliver a reminder. Real WhatsApp Business API or IVR calls can implement this later. */
export interface ReminderChannel {
  readonly id: ReminderChannelId;
  readonly simulated: boolean;
  send(msg: ReminderMessage, onEvent?: (e: CallEvent) => void): Promise<ChannelResult>;
}

export function whatsappUrl(msg: Pick<ReminderMessage, 'phone' | 'text'>): string {
  const phone = (msg.phone ?? '').replace(/[^\d]/g, '');
  return `https://wa.me/${phone}?text=${encodeURIComponent(msg.text)}`;
}

/** Opens WhatsApp with the message prefilled; the owner presses Send there. */
export class WhatsAppLinkChannel implements ReminderChannel {
  readonly id = 'whatsapp' as const;
  readonly simulated = false;
  constructor(private readonly open: (url: string) => void) {}
  async send(msg: ReminderMessage): Promise<ChannelResult> {
    const url = whatsappUrl(msg);
    try { this.open(url); return { status: 'opened', url }; } catch { return { status: 'failed', url }; }
  }
}

/** Scripted buyer replies, in the buyer's language. All of them promise Friday. */
export const SCRIPTED_REPLIES: Record<Lang, string> = {
  hi: 'Friday tak payment kar denge.',
  gu: 'Shukravare payment kari daish.',
  en: 'We will pay by Friday.',
};

/**
 * Plays the reminder as a phone call (text-to-speech) and returns a scripted reply.
 * Clearly simulated: nothing is dialled.
 */
export class SimulatedCallChannel implements ReminderChannel {
  readonly id = 'call' as const;
  readonly simulated = true;
  constructor(private readonly speech: SpeechOutput, private readonly wait: (ms: number) => Promise<void>, private readonly replies = SCRIPTED_REPLIES) {}
  async send(msg: ReminderMessage, onEvent: (e: CallEvent) => void = () => {}): Promise<ChannelResult> {
    onEvent({ type: 'dialing' });
    await this.wait(1200);
    onEvent({ type: 'connected' });
    await this.wait(400);
    onEvent({ type: 'speaking', text: msg.text });
    await this.speech.speak(msg.text, msg.lang);
    await this.wait(600);
    const reply = this.replies[msg.lang];
    onEvent({ type: 'reply', text: reply });
    await this.speech.speak(reply, msg.lang, { voice: 'buyer' });
    await this.wait(500);
    onEvent({ type: 'ended' });
    return { status: 'answered', reply };
  }
}
