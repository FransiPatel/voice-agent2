import { Printer, X } from 'lucide-react';
import { formatINR } from '../domain/money';
import { formatIndianMobile } from '../domain/phone';
import { fullDate } from '../app/i18n';
import { useAppState, useStore, useT } from './useStore';

/** One-page printable dispute file. Kept in English: it is a record to share with the buyer or an adviser. */
export function DisputeView({ buyerId }: { buyerId: string }) {
  const s = useStore(); useAppState(); const t = useT();
  const f = s.disputeFile(buyerId);
  const d = (x: string) => fullDate(x, 'en');
  const th = 'border border-stone-300 bg-stone-100 px-2 py-1 text-left font-semibold';
  const td = 'border border-stone-300 px-2 py-1 align-top';
  const status = { kept: 'Kept', broken: 'Broken', open: 'Open' } as const;
  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-stone-900/90 p-3 sm:p-6" role="dialog" aria-label={t.disputeTitle} data-testid="dispute">
      <div className="mx-auto mb-3 flex max-w-[800px] justify-end gap-2">
        <button type="button" onClick={() => window.print()} className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-brand px-5 font-semibold text-white"><Printer size={18} />{t.print}</button>
        <button type="button" onClick={() => s.closeDispute()} className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-white px-5 font-semibold"><X size={18} />{t.close}</button>
      </div>
      <article id="dispute-paper" className="mx-auto max-w-[800px] rounded-lg bg-white p-6 text-[12.5px] leading-snug text-stone-900 shadow-2xl sm:p-8">
        <header className="flex flex-wrap items-start justify-between gap-3 border-b-2 border-stone-800 pb-3">
          <div>
            <h1 className="text-xl font-bold">Payment Dispute File</h1>
            <p>Generated {d(f.generatedOn)}</p>
          </div>
          <div className="text-right">
            <p className="text-[11px] text-stone-500">Total due</p>
            <p className="text-2xl font-bold">{formatINR(f.totalDue)}</p>
            <p className="font-semibold text-red-700">{f.daysOverdue} days overdue</p>
          </div>
        </header>
        <section className="mt-3 grid grid-cols-2 gap-4">
          <div><p className="text-[11px] font-semibold text-stone-500">Supplier</p><p className="font-semibold">{f.supplier.name}</p><p>{f.supplier.owner}</p><p>{f.supplier.city}</p><p>{f.supplier.phone}</p></div>
          <div><p className="text-[11px] font-semibold text-stone-500">Buyer</p><p className="font-semibold">{f.buyer.name}</p>{f.buyer.phone && <p>{formatIndianMobile(f.buyer.phone)}</p>}<p>Customer since {d(f.buyer.createdOn)}</p></div>
        </section>

        <h2 className="mb-1 mt-4 border-b border-stone-400 text-[12px] font-bold">Bills</h2>
        <div className="overflow-x-auto"><table className="w-full border-collapse">
          <thead><tr><th className={th}>Bill no.</th><th className={th}>Date</th><th className={th}>Due</th><th className={`${th} text-right`}>Amount</th><th className={`${th} text-right`}>Paid</th><th className={`${th} text-right`}>Balance</th><th className={`${th} text-right`}>Days late</th></tr></thead>
          <tbody>{f.bills.map(b => <tr key={b.billNo}><td className={td}>{b.billNo}{b.source !== 'voice' && b.source !== 'seed' ? ` (${b.source})` : ''}</td><td className={td}>{d(b.date)}</td><td className={td}>{d(b.dueDate)}</td><td className={`${td} text-right`}>{formatINR(b.amount)}</td><td className={`${td} text-right`}>{formatINR(b.paid)}</td><td className={`${td} text-right font-semibold`}>{formatINR(b.balance)}</td><td className={`${td} text-right`}>{b.daysLate || '—'}</td></tr>)}</tbody>
        </table></div>

        <h2 className="mb-1 mt-4 border-b border-stone-400 text-[12px] font-bold">Payments received</h2>
        {f.payments.length ? <table className="w-full border-collapse"><thead><tr><th className={th}>Date</th><th className={`${th} text-right`}>Amount</th><th className={th}>Applied to</th></tr></thead>
          <tbody>{f.payments.map((p, i) => <tr key={i}><td className={td}>{d(p.date)}</td><td className={`${td} text-right`}>{formatINR(p.amount)}</td><td className={td}>{p.appliedTo}</td></tr>)}</tbody></table> : <p>None recorded.</p>}

        <h2 className="mb-1 mt-4 border-b border-stone-400 text-[12px] font-bold">Reminders</h2>
        {f.reminders.length ? <table className="w-full border-collapse"><thead><tr><th className={th}>Date</th><th className={th}>Channel</th><th className={th}>Status</th><th className={th}>Message</th></tr></thead>
          <tbody>{f.reminders.map((r, i) => <tr key={i} data-testid="evidence-reminder"><td className={`${td} whitespace-nowrap`}>{d(r.date)}</td><td className={td}>WhatsApp</td><td className={`${td} whitespace-nowrap`}>{r.status === 'cancelled' ? 'Cancelled' : 'Opened in WhatsApp'}</td><td className={`${td} whitespace-pre-line`}>{r.text}</td></tr>)}</tbody></table> : <p>None recorded.</p>}
        <p className="mt-1 text-[11px] text-stone-500">“Opened in WhatsApp” means the message was prepared in the supplier’s WhatsApp; DueNote does not confirm delivery.</p>

        <h2 className="mb-1 mt-4 border-b border-stone-400 text-[12px] font-bold">Promises to pay</h2>
        <table className="w-full border-collapse"><thead><tr><th className={th}>Made on</th><th className={th}>Promised for</th><th className={`${th} text-right`}>Owed then</th><th className={th}>Buyer’s words</th><th className={th}>Status</th></tr></thead>
          <tbody>{f.promises.map((p, i) => <tr key={i}><td className={td}>{d(p.madeOn)}</td><td className={td}>{d(p.promisedDate)}</td><td className={`${td} text-right`}>{formatINR(p.amountDue)}</td><td className={`${td} italic`}>“{p.quote}”</td><td className={`${td} font-bold ${p.status === 'broken' ? 'text-red-700' : ''}`}>{status[p.status]}</td></tr>)}</tbody></table>

        <footer className="mt-5 border-t border-stone-300 pt-2 text-[11px] text-stone-600">Prepared with DueNote. This is an organised record, not legal advice.</footer>
      </article>
    </div>
  );
}
