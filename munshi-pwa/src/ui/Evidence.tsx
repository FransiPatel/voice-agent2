import { Printer, X } from 'lucide-react';
import { store, useStore } from '../store';
import { balanceOf, billsOf, brokenCount, buyerById, lateDaysOf, openBills } from '../domain/rules';
import { fmtDate } from '../lib/dates';
import { inr } from '../lib/money';
import { t } from '../i18n';

/** Printable one-page record. Print / Save PDF uses window.print with print CSS (only #evidence-paper prints). */
export function EvidenceFile({ id }: { id: string }) {
  const st = useStore(), d = st.data, lang = d.settings.lang, b = buyerById(d, id)!;
  const D = (s: string) => fmtDate(s, 'en', false, true);
  const first = openBills(d, id)[0];
  type Ev = { date: string; o: number; kind: string; detail: string; amt: string; bad?: boolean };
  const ev: Ev[] = []; let o = 0;
  billsOf(d, id).forEach(x => ev.push({ date: x.date, o: o++, kind: 'Bill', detail: `${x.no} · ${x.creditDays} days credit · due ${D(x.due)}`, amt: inr(x.amount) }));
  d.reminders.filter(r => r.buyerId === id).forEach(r => ev.push({ date: r.date, o: o++, kind: 'Reminder', detail: `WhatsApp reminder in ${({ gu: 'Gujarati', hi: 'Hindi', en: 'English' } as const)[r.lang]}`, amt: '' }));
  d.promises.filter(p => p.buyerId === id && p.status !== 'replaced').forEach(p => ev.push({ date: p.madeOn, o: o++, kind: 'Promise', detail: `Promised to pay by ${D(p.promisedDate)}${p.quote ? ` — “${p.quote}”` : ''}`, amt: p.status === 'broken' ? 'Broken' : p.status === 'kept' ? 'Kept' : 'Open', bad: p.status === 'broken' }));
  d.payments.filter(p => p.buyerId === id).forEach(p => ev.push({ date: p.date, o: o++, kind: 'Payment', detail: `Applied to ${p.applied.join(', ') || '—'}`, amt: inr(p.amount) }));
  ev.sort((a, c) => a.date.localeCompare(c.date) || a.o - c.o);
  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/70 px-3 py-4" data-testid="evidence">
      <div className="mx-auto mb-3 flex max-w-[794px] justify-end gap-2">
        <button type="button" onClick={() => store.closeEvidence()} className="inline-flex h-11 items-center gap-1.5 rounded-xl bg-white/15 px-4 text-[14px] font-semibold text-white" data-testid="evidence-close"><X size={16} />{t(lang, 'close')}</button>
        <button type="button" onClick={() => window.print()} className="inline-flex h-11 items-center gap-1.5 rounded-xl bg-brand px-4 text-[14px] font-semibold text-on-brand" data-testid="evidence-print"><Printer size={16} />{t(lang, 'evBtnPrint')}</button>
      </div>
      <article id="evidence-paper" className="mx-auto max-w-[794px] rounded-md bg-white p-6 text-[13px] leading-snug text-[#111] sm:p-10" data-testid="evidence-paper" style={{ fontFamily: 'Mukta, system-ui, sans-serif' }}>
        <h1 className="text-[22px] font-bold">Evidence file: {b.name}</h1>
        <p className="mt-1 text-[#444]">Supplier: <b>{d.settings.businessName || '—'}</b>{d.settings.ownerName ? ` (${d.settings.ownerName})` : ''} · Buyer: <b>{b.name}</b>{b.phone ? `, ${b.phone}` : ''} · Prepared on {D(st.today)}</p>
        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {[['Amount pending', inr(balanceOf(d, id))], ['First due date', first ? D(first.due) : '—'], ['Broken promises', String(brokenCount(d, id))], ['Days late', String(lateDaysOf(d, id, st.today))]].map(([k, v]) => (
            <div key={k} className="rounded-md border border-[#bbb] px-2.5 py-2"><p className="text-[11.5px] text-[#555]">{k}</p><p className="text-[17px] font-bold">{v}</p></div>
          ))}
        </div>
        <h2 className="mb-1.5 mt-5 border-b-2 border-[#111] pb-0.5 text-[14px] font-bold">Dated history</h2>
        <table className="w-full border-collapse text-[12.5px]">
          <thead><tr className="bg-[#f3f3f3] text-left"><th className="border border-[#ccc] px-1.5 py-1">Date</th><th className="border border-[#ccc] px-1.5 py-1">Event</th><th className="border border-[#ccc] px-1.5 py-1">Details</th><th className="border border-[#ccc] px-1.5 py-1 text-right">Amount / result</th></tr></thead>
          <tbody>{ev.map((e, i) => <tr key={i}><td className="border border-[#ccc] px-1.5 py-1 align-top">{D(e.date)}</td><td className="border border-[#ccc] px-1.5 py-1 align-top">{e.kind}</td><td className="border border-[#ccc] px-1.5 py-1 align-top">{e.detail}</td><td className={`border border-[#ccc] px-1.5 py-1 text-right align-top ${e.bad ? 'font-bold text-[#B91C1C]' : ''}`}>{e.amt}</td></tr>)}</tbody>
        </table>
        <p className="mt-6 border-t border-[#999] pt-2 text-[12px] text-[#444]">This is an organised record, not legal advice.</p>
      </article>
    </div>
  );
}
