import type { Lang } from '../domain/types';

const fmt = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });
/** Indian grouping everywhere: ₹1,85,000 */
export const inr = (n: number): string => '₹' + fmt.format(Math.round(n));
export const num = (n: number): string => fmt.format(Math.round(n));

const EN1 = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const EN10 = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
const en99 = (n: number) => (n < 20 ? EN1[n] : EN10[Math.floor(n / 10)] + (n % 10 ? '-' + EN1[n % 10] : ''));

function split(n: number) {
  const cr = Math.floor(n / 1e7); n %= 1e7; const lk = Math.floor(n / 1e5); n %= 1e5; const th = Math.floor(n / 1000); n %= 1000;
  return { cr, lk, th, h: Math.floor(n / 100), r: n % 100 };
}
/** How Munshi says an amount. English in words; Gujarati/Hindi as "40 હજાર" so the phone's voice reads it naturally. */
export function spokenAmount(n: number, lang: Lang): string {
  const s = split(Math.round(n)), p: string[] = [];
  if (lang === 'en') {
    if (s.cr) p.push(en99(s.cr) + ' crore'); if (s.lk) p.push(en99(s.lk) + ' lakh'); if (s.th) p.push(en99(s.th) + ' thousand');
    if (s.h) p.push(EN1[s.h] + ' hundred'); if (s.r) p.push(en99(s.r));
    return (p.join(' ') || 'zero') + ' rupees';
  }
  const u = lang === 'gu' ? { cr: 'કરોડ', lk: 'લાખ', th: 'હજાર', h: 'સો', r: 'રૂપિયા' } : { cr: 'करोड़', lk: 'लाख', th: 'हज़ार', h: 'सौ', r: 'रुपये' };
  if (s.cr) p.push(`${s.cr} ${u.cr}`); if (s.lk) p.push(`${s.lk} ${u.lk}`); if (s.th) p.push(`${s.th} ${u.th}`);
  if (s.h) p.push(`${s.h} ${u.h}`); if (s.r) p.push(String(s.r));
  return `${p.join(' ') || '0'} ${u.r}`;
}
