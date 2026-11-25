import { ArrowLeft, BellRing, CalendarPlus, FileText, IndianRupee, Plus } from 'lucide-react';
import { billBalance, billStatus, oldestFirst, timeline } from '../../domain/rules';
import { formatINR } from '../../domain/money';
import type { Lang } from '../../domain/types';
import { fullDate, shortDate } from '../../app/i18n';
import { useAppState, useStore, useT } from '../useStore';
import { Btn, SourceTag, StatusBadge } from '../components';

export function BuyerScreen({ id }: { id: string }) {
  const s = useStore(); const { data } = useAppState(); const t = useT();
  const lang = data.settings.uiLang;
  const b = data.buyers.find(x => x.id === id);
  if (!b) return null;
  const sum = s.summaries().find(x => x.buyer.id === id)!;
  const bills = oldestFirst(data.bills.filter(x => x.buyerId === id));
  const ev = timeline(data, id);
  const langs: [Lang, string][] = [['hi', 'हिंदी'], ['gu', 'ગુજરાતી'], ['en', 'English']];

  return (
    <div className="flex flex-col gap-4 pb-4">
      <div className="sticky top-0 z-10 -mx-4 flex items-center gap-2 bg-paper/95 px-2 py-2 backdrop-blur">
        <button type="button" onClick={() => s.goHome()} aria-label={t.back} className="grid size-11 place-items-center rounded-xl"><ArrowLeft /></button>
        <h1 className="min-w-0 flex-1 truncate text-xl font-bold">{b.name}</h1>
        <StatusBadge status={sum.status} />
      </div>

      <section className="rounded-2xl border border-line bg-card p-5 shadow-sm">
        <p className="text-[13.5px] font-semibold text-muted uppercase tracking-wider">{t.balance}</p>
        <p className={`text-[34px] font-bold tabular-nums tracking-tight leading-tight mt-0.5 ${sum.daysOverdue > 0 ? 'text-red' : 'text-ink'}`}>{formatINR(sum.balance)}</p>
        <p className="mt-1.5 text-[14px] text-muted">
          {[sum.daysOverdue > 0 ? t.daysLate(sum.daysOverdue) : null, sum.openPromise ? t.promisedFor(shortDate(sum.openPromise.promisedDate, lang)) : null, sum.brokenPromises ? t.brokenN(sum.brokenPromises) : null].filter(Boolean).join(' · ')}
        </p>
        <div className="mt-4 grid grid-cols-2 gap-2">
          {sum.balance > 0 && <Btn tone="primary" onClick={() => void s.start('reminder', id)}><BellRing size={17} />{t.remind}</Btn>}
          {sum.balance > 0 && <Btn tone="secondary" onClick={() => void s.start('payment', id)}><IndianRupee size={17} />{t.payment}</Btn>}
          <Btn onClick={() => void s.start('sale', id)}><Plus size={17} />{t.addSale}</Btn>
          {sum.balance > 0 && <Btn onClick={() => void s.start('promise', id)}><CalendarPlus size={17} />{t.promise}</Btn>}
          {sum.status === 'dispute-ready' && <Btn tone="danger" className="col-span-2" onClick={() => s.openDispute(id)}><FileText size={17} />{t.disputeFile}</Btn>}
        </div>
      </section>

      <section className="rounded-2xl border border-line bg-card p-4 shadow-sm">
        <label className="flex items-center justify-between gap-3 text-[15px]">
          <span className="font-semibold text-ink">{t.reminderLang}</span>
          <select value={b.preferredLang} onChange={e => s.setBuyerLang(id, e.target.value as Lang)} className="min-h-11 rounded-xl bg-paper px-3 ring-1 ring-line text-ink font-medium">
            {langs.map(([l, n]) => <option key={l} value={l}>{n}</option>)}
          </select>
        </label>
        {b.phone && <p className="mt-2 text-[14px] text-muted">{t.phone}: +{b.phone}</p>}
      </section>

      <section>
        <h2 className="mb-2 text-[13.5px] font-bold uppercase tracking-wider text-muted">{t.bills}</h2>
        <div className="overflow-hidden rounded-2xl border border-line bg-card shadow-sm divide-y divide-line">
          {bills.length === 0 && <p className="p-4 text-sm text-muted">{t.nothingYet}</p>}
          {bills.map(bill => {
            const bal = billBalance(bill, data.payments), st = billStatus(bill, data.payments, data.today);
            return (
              <div key={bill.id} className="p-3.5 transition-colors hover:bg-chip/40" data-testid="bill-row">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate font-bold text-ink text-[16px]">{bill.billNo}</span>
                  <span className="font-bold tabular-nums text-ink text-[17px]">{formatINR(bill.amount)}</span>
                </div>
                <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[13.5px] text-muted">
                  <StatusBadge status={st} />
                  <span>{fullDate(bill.date, lang)} → {t.dueDate}: {fullDate(bill.dueDate, lang)}</span>
                  {bal > 0 && bal < bill.amount && <span>· {t.balance}: {formatINR(bal)}</span>}
                  {!['voice', 'manual', 'seed'].includes(bill.source) && <SourceTag label={t.from(t.sourceName[bill.source])} />}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section>
        <h2 className="mb-2 text-[13.5px] font-bold uppercase tracking-wider text-muted">{t.timeline}</h2>
        <ol className="overflow-hidden rounded-2xl border border-line bg-card shadow-sm divide-y divide-line">
          {ev.map((e, i) => (
            <li key={i} className="flex gap-3 p-3.5 transition-colors hover:bg-chip/40">
              <span className="w-20 shrink-0 text-[13.5px] font-semibold text-muted">{shortDate(e.date, lang)}</span>
              <span className={`text-[15px] leading-snug ${e.kind === 'promise-broken' ? 'font-semibold text-red' : e.kind === 'promise-kept' || e.kind === 'payment' ? 'font-semibold text-green' : 'text-ink'}`}>
                {e.kind === 'bill' ? t.ev.bill(formatINR(e.amount!), e.detail!) : e.kind === 'payment' ? t.ev.payment(formatINR(e.amount!))
                  : e.kind === 'reminder' ? t.ev.reminder(t.channel[e.detail as 'whatsapp' | 'call']) : e.kind === 'promise' ? t.ev.promise(e.detail ?? '')
                  : t.ev[e.kind]}
              </span>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
