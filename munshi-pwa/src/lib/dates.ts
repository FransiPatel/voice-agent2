import type { ISODate, Lang } from '../domain/types';

const pad = (n: number) => String(n).padStart(2, '0');
export const toISO = (d: Date): ISODate => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
/** parse at noon so DST never shifts the day */
export const fromISO = (s: ISODate): Date => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12); };
export const todayISO = (): ISODate => toISO(new Date());
export const addDays = (s: ISODate, n: number): ISODate => { const d = fromISO(s); d.setDate(d.getDate() + n); return toISO(d); };
export const diffDays = (a: ISODate, b: ISODate): number => Math.round((fromISO(a).getTime() - fromISO(b).getTime()) / 864e5);
export const weekday = (s: ISODate): number => fromISO(s).getDay();

const MON: Record<Lang, string[]> = {
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  gu: ['જાન્યુ', 'ફેબ્રુ', 'માર્ચ', 'એપ્રિલ', 'મે', 'જૂન', 'જુલાઈ', 'ઑગ', 'સપ્ટે', 'ઑક્ટો', 'નવે', 'ડિસે'],
  hi: ['जन॰', 'फ़र॰', 'मार्च', 'अप्रैल', 'मई', 'जून', 'जुल॰', 'अग॰', 'सित॰', 'अक्टू॰', 'नव॰', 'दिस॰']
};
const MONF: Record<Lang, string[]> = {
  en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
  gu: ['જાન્યુઆરી', 'ફેબ્રુઆરી', 'માર્ચ', 'એપ્રિલ', 'મે', 'જૂન', 'જુલાઈ', 'ઑગસ્ટ', 'સપ્ટેમ્બર', 'ઑક્ટોબર', 'નવેમ્બર', 'ડિસેમ્બર'],
  hi: ['जनवरी', 'फ़रवरी', 'मार्च', 'अप्रैल', 'मई', 'जून', 'जुलाई', 'अगस्त', 'सितंबर', 'अक्टूबर', 'नवंबर', 'दिसंबर']
};
const WD: Record<Lang, string[]> = {
  en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
  gu: ['રવિ', 'સોમ', 'મંગળ', 'બુધ', 'ગુરુ', 'શુક્ર', 'શનિ'],
  hi: ['रवि', 'सोम', 'मंगल', 'बुध', 'गुरु', 'शुक्र', 'शनि']
};
const WDF: Record<Lang, string[]> = {
  en: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
  gu: ['રવિવાર', 'સોમવાર', 'મંગળવાર', 'બુધવાર', 'ગુરુવાર', 'શુક્રવાર', 'શનિવાર'],
  hi: ['रविवार', 'सोमवार', 'मंगलवार', 'बुधवार', 'गुरुवार', 'शुक्रवार', 'शनिवार']
};

/** "શુક્ર, 27 નવે" */
export function fmtDate(s: ISODate, lang: Lang, withWeekday = true, withYear = false): string {
  const d = fromISO(s);
  return `${withWeekday ? WD[lang][d.getDay()] + ', ' : ''}${d.getDate()} ${MON[lang][d.getMonth()]}${withYear ? ' ' + d.getFullYear() : ''}`;
}
/** for speech: "શુક્રવાર 27 નવેમ્બર" */
export function spokenDate(s: ISODate, lang: Lang): string {
  const d = fromISO(s);
  return `${WDF[lang][d.getDay()]} ${d.getDate()} ${MONF[lang][d.getMonth()]}`;
}
export const weekdayName = (i: number, lang: Lang) => WDF[lang][i];
