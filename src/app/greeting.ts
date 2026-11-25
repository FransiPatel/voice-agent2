import { totals } from '../domain/rules';
import type { AppData } from '../domain/types';
import { strings } from './i18n';
import type { RenderedReply, ReplyLocale } from './replies';

/** "Good morning, Rameshbhai. 3 buyers are late." (in the UI language). Shown on load and after Reset. */
export function greetingText(data: AppData, hour = new Date().getHours()): string {
  const t = strings(data.settings.uiLang);
  const part = hour < 12 ? t.goodMorning : hour < 17 ? t.goodAfternoon : t.goodEvening;
  const first = (data.business.owner || '').trim().split(/\s+/)[0];
  const late = totals(data).lateBuyers;
  return `${part}${first ? `, ${first}` : ''}. ${late > 0 ? t.greetLate(late) : t.greetOk}`;
}
export const greetingReply = (data: AppData, locale: ReplyLocale): RenderedReply => { const text = greetingText(data); return { display: text, speech: text, locale }; };
