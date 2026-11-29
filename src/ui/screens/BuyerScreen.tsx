import { useState } from 'react';
import { ArrowLeft, BellRing, CalendarPlus, FileText, IndianRupee, MessageSquareReply, Mic, Plus, Square } from 'lucide-react';
import { billBalance, billStatus, oldestFirst, timeline } from '../../domain/rules';
import { formatINR } from '../../domain/money';
import { formatIndianMobile } from '../../domain/phone';
import type { Buyer, Lang } from '../../domain/types';
import { fullDate, shortDate } from '../../app/i18n';
import { useAppState, useStore, useT } from '../useStore';
import { Btn, SourceTag, StatusBadge } from '../components';

export function BuyerScreen({ id }: { id: string }) {
  const s = useStore(); const { data } = useAppState(); const t = useT();
  const [replying, setReplying] = useState(false);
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
        <p className={`text-[34px] font-bold tabular-nums tracking-tight leading-tight mt-0.5 ${sum.daysOverdue > 0 ? 'text-red' : 'text-ink'}`} data-testid="buyer-balance">{formatINR(sum.balance)}</p>
        <p className="mt-1.5 text-[14px] text-muted">
          {[sum.daysOverdue > 0 ? t.daysLate(sum.daysOverdue) : null, sum.openPromise ? t.promisedFor(shortDate(sum.openPromise.promisedDate, lang)) : null, sum.brokenPromises ? t.brokenN(sum.brokenPromises) : null].filter(Boolean).join(' · ')}
        </p>
        <div className="mt-4 grid grid-cols-2 gap-2">
          {sum.balance > 0 && <Btn tone="primary" onClick={() => void s.start('reminder', id)}><BellRing size={17} />{t.remind}</Btn>}
          {sum.balance > 0 && <Btn tone="secondary" onClick={() => void s.start('payment', id)}><IndianRupee size={17} />{t.payment}</Btn>}
          <Btn onClick={() => void s.start('sale', id)}><Plus size={17} />{t.addSale}</Btn>
          {sum.balance > 0 && <Btn onClick={() => void s.start('promise', id)}><CalendarPlus size={17} />{t.promise}</Btn>}
          {sum.balance > 0 && <Btn className="col-span-2" onClick={() => setReplying(r => !r)} aria-expanded={replying} data-testid="buyer-replied"><MessageSquareReply size={17} />{t.buyerReplied}</Btn>}
          {sum.status === 'dispute-ready' && <Btn tone="danger" className="col-span-2" onClick={() => s.openDispute(id)}><FileText size={17} />{t.disputeFile}</Btn>}
        </div>
        {replying && sum.balance > 0 && <ReplyBox buyerId={id} onDone={() => setReplying(false)} />}
      </section>

      <section className="rounded-2xl border border-line bg-card p-4 shadow-sm">
        <label className="flex items-center justify-between gap-3 text-[15px]">
          <span className="font-semibold text-ink">{t.reminderLang}</span>
          <select value={b.preferredLang} onChange={e => s.setBuyerLang(id, e.target.value as Lang)} className="min-h-11 rounded-xl bg-paper px-3 ring-1 ring-line text-ink font-medium">
            {langs.map(([l, n]) => <option key={l} value={l}>{n}</option>)}
          </select>
        </label>
        <PhoneField key={`${b.id}:${b.phone ?? ''}`} buyer={b} />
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
        <ol className="overflow-hidden rounded-2xl border border-line bg-card shadow-sm divide-y divide-line" data-testid="buyer-timeline">
          {ev.map((e, i) => (
            <li key={i} className="flex gap-3 p-3.5 transition-colors hover:bg-chip/40">
              <span className="w-20 shrink-0 text-[13.5px] font-semibold text-muted">{shortDate(e.date, lang)}</span>
              <span className={`text-[15px] leading-snug ${e.kind === 'promise-broken' ? 'font-semibold text-red' : e.kind === 'promise-kept' || e.kind === 'payment' ? 'font-semibold text-green' : 'text-ink'}`}>
                {e.kind === 'bill' ? t.ev.bill(formatINR(e.amount!), e.detail!) : e.kind === 'payment' ? t.ev.payment(formatINR(e.amount!))
                  : e.kind === 'reminder' ? t.ev.reminder(t.reminderStatus[e.detail as 'opened' | 'cancelled'] ?? '') : e.kind === 'promise' ? t.ev.promise(e.detail ?? '')
                  : t.ev[e.kind]}
              </span>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}

/** Optional Indian mobile, used for the wa.me link. Validated before saving; blank clears it. */
function PhoneField({ buyer }: { buyer: Buyer }) {
  const s = useStore(); const t = useT();
  const [value, setValue] = useState(buyer.phone ? formatIndianMobile(buyer.phone) : '');
  const [error, setError] = useState(false);
  const [saved, setSaved] = useState(false);
  const save = () => {
    const ok = s.setBuyerPhone(buyer.id, value);
    setError(!ok); setSaved(ok);
  };
  return (
    <form className="mt-3" onSubmit={e => { e.preventDefault(); save(); }} noValidate>
      <label htmlFor={`phone-${buyer.id}`} className="text-[15px] font-semibold text-ink">{t.phoneOptional}</label>
      <div className="mt-1.5 flex gap-2">
        <input id={`phone-${buyer.id}`} type="tel" inputMode="tel" autoComplete="off" value={value} placeholder={t.phonePlaceholder}
          onChange={e => { setValue(e.target.value); setError(false); setSaved(false); }} aria-invalid={error} aria-describedby={error ? `phone-err-${buyer.id}` : undefined}
          className={`min-h-11 min-w-0 flex-1 rounded-xl bg-paper px-3 text-[16px] ring-1 ${error ? 'ring-red' : 'ring-line'}`} data-testid="buyer-phone" />
        <Btn type="submit" data-testid="buyer-phone-save">{saved ? '✓' : t.save}</Btn>
      </div>
      {error && <p id={`phone-err-${buyer.id}`} role="alert" className="mt-1.5 text-[13.5px] font-semibold text-red">{t.phoneInvalid}</p>}
    </form>
  );
}

/** "Buyer replied": the owner types or speaks the buyer's words; they go through the promise intent and the confirm sheet. */
function ReplyBox({ buyerId, onDone }: { buyerId: string; onDone(): void }) {
  const s = useStore(); const st = useAppState(); const t = useT();
  const [text, setText] = useState('');
  const submit = () => { if (!text.trim()) return; void s.buyerReplied(buyerId, text, 'typed'); setText(''); onDone(); };
  return (
    <form className="mt-3 space-y-2 rounded-xl bg-paper p-3 ring-1 ring-line" onSubmit={e => { e.preventDefault(); submit(); }} data-testid="reply-box">
      <p className="text-[13.5px] text-muted">{t.replyHint}</p>
      <div className="flex gap-2">
        <input value={st.listening && st.interim ? st.interim : text} onChange={e => setText(e.target.value)} placeholder={t.replyPlaceholder} aria-label={t.buyerReplied} autoFocus
          className="min-h-12 min-w-0 flex-1 rounded-xl bg-card px-3 text-[16px] ring-1 ring-line" data-testid="reply-input" />
        <button type="button" onClick={() => { s.dictate(v => setText(v)); }} aria-label={st.listening ? t.stop : t.speakReply} title={t.speakReply}
          className={`grid size-12 shrink-0 place-items-center rounded-xl text-white ${st.listening ? 'bg-red' : 'bg-kesar'}`}>
          {st.listening ? <Square size={18} fill="currentColor" /> : <Mic size={20} />}
        </button>
      </div>
      <Btn tone="primary" type="submit" className="w-full" disabled={!text.trim()} data-testid="reply-submit">{t.next}</Btn>
    </form>
  );
}
