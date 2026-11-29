import { normaliseIndianMobile } from '../../domain/phone';

/**
 * WhatsApp click-to-chat link with the reminder prefilled. The owner presses Send in WhatsApp,
 * so DueNote can only say the chat was opened, never that the message was delivered.
 *  - valid Indian mobile → https://wa.me/91XXXXXXXXXX?text=…
 *  - no / invalid number → https://wa.me/?text=… (WhatsApp asks the owner to pick the contact)
 */
export function whatsappUrl(msg: { phone?: string; text: string }): string {
  const phone = normaliseIndianMobile(msg.phone);
  return `https://wa.me/${phone ?? ''}?text=${encodeURIComponent(msg.text)}`;
}
