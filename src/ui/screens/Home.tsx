import { useEffect, useRef } from 'react';
import { BellRing, Download, IndianRupee, ListChecks, Plus, Upload, Volume2, VolumeX } from 'lucide-react';
import { sortForHome, totals } from '../../domain/rules';
import { diffDays } from '../../domain/dates';
import { formatINR } from '../../domain/money';
import type { Lang } from '../../domain/types';
import { shortDate } from '../../app/i18n';
import { useAppState, useStore, useT } from '../useStore';
import { StatusBadge, railClass } from '../components';

export function LangToggle() {
  const s = useStore(); const lang = useAppState().data.settings.uiLang;
  const opts: [Lang, string][] = [['en', 'EN'], ['hi', 'हिंदी'], ['gu', 'ગુજરાતી']];
  return (
    <div role="group" aria-label="Language" className="flex rounded-xl bg-[#f0e7d3] p-1">
      {opts.map(([l, label]) => (
        <button key={l} type="button" aria-pressed={lang === l} onClick={() => s.setUiLang(l)}
          className={`min-h-9 rounded-lg px-2.5 text-sm font-semibold ${lang === l ? 'bg-white text-brand-dark shadow-sm' : 'text-muted'}`}>{label}</button>
      ))}
    </div>
  );
}

export function Home() {
  const s = useStore(); const st = useAppState(); const t = useT();
  const { data } = st; const lang = data.settings.uiLang;
  const tot = totals(data);
  const list = sortForHome(s.summaries());
  const listRef = useRef<HTMLDivElement>(null);

  // bring highlighted buyers into view
  useEffect(() => {
    if (!st.highlight.length) return;
    const el = listRef.current?.querySelector(`[data-buyer="${st.highlight[0]}"]`);
    el?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [st.highlight]);

  return (
    <div className="flex flex-col gap-4 pb-4">
      <header className="sticky top-0 z-10 -mx-4 space-y-3 bg-paper/95 px-4 pb-3 pt-2 backdrop-blur">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h1 className="text-2xl font-bold leading-8 text-brand-dark">{t.appName}</h1>
            <p className="truncate text-sm text-muted" data-testid="today">{t.today}: {shortDate(data.today, lang)}</p>
          </div>
          <div className="flex items-center gap-1.5">
            <LangToggle />
            <button type="button" onClick={() => s.toggleMute()} aria-label={data.settings.muted ? t.unmute : t.mute} title={data.settings.muted ? t.unmute : t.mute}
              className="grid size-10 place-items-center rounded-xl text-muted ring-1 ring-line">
              {data.settings.muted ? <VolumeX size={20} /> : <Volume2 size={20} />}
            </button>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-2xl bg-brand px-4 py-3 text-white shadow-sm">
            <p className="text-[13px] opacity-90">{t.totalDue}</p>
            <p className="text-2xl font-bold tabular-nums" data-testid="total-due">{formatINR(tot.due)}</p>
          </div>
          <div className="rounded-2xl bg-white px-4 py-3 shadow-sm ring-1 ring-line">
            <p className="text-[13px] text-muted">{t.overdueTotal}</p>
            <p className="text-2xl font-bold tabular-nums text-red-700">{formatINR(tot.overdue)}</p>
            <p className="text-[12px] text-muted">{t.lateBuyers(tot.lateBuyers)}</p>
          </div>
        </div>
      </header>

      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1" role="toolbar">
        <QuickBtn icon={<ListChecks size={18} />} label={t.whoOwes} onClick={() => void s.askPending()} />
        <QuickBtn icon={<Plus size={18} />} label={t.addSale} onClick={() => void s.start('sale')} />
        <QuickBtn icon={<Upload size={18} />} label={t.import} onClick={() => s.openImport()} testid="open-import" />
        <QuickBtn icon={<Download size={18} />} label={t.exportTally} onClick={() => void s.exportPayments('tally')} />
      </div>

      <div ref={listRef} className="flex flex-col gap-3" data-testid="buyer-list">
        {list.map(x => {
          const b = x.buyer;
          const hl = st.highlight.includes(b.id);
          const line: string[] = [];
          if (x.daysOverdue > 0) line.push(t.daysLate(x.daysOverdue));
          else if (x.balance > 0 && x.nextDue) line.push(t.dueIn(diffDays(x.nextDue, data.today)));
          else if (x.status === 'paid') line.push(t.allPaid);
          else if (x.status === 'no-bills') line.push(t.nothingYet);
          if (x.openPromise) line.push(`${t.promisedFor(shortDate(x.openPromise.promisedDate, lang))} · ${t.followUp(shortDate(x.openPromise.followUpDate, lang))}`);
          if (x.brokenPromises > 0) line.push(t.brokenN(x.brokenPromises));
          return (
            <article key={b.id + (hl ? '-hl' : '')} data-buyer={b.id} data-highlighted={hl || undefined}
              className={`relative overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-line ${hl ? 'glow ring-2 ring-emerald-500' : ''}`}>
              <span className={`absolute inset-y-0 left-0 w-1.5 ${railClass(x.status)}`} aria-hidden />
              <button type="button" onClick={() => s.openBuyer(b.id)} className="block w-full px-4 pb-2 pl-5 pt-3 text-left">
                <div className="flex items-start justify-between gap-3">
                  <h2 className="min-w-0 truncate text-[17px] font-semibold leading-6">{b.name}</h2>
                  <span className={`shrink-0 text-xl font-bold tabular-nums ${x.daysOverdue > 0 ? 'text-red-700' : ''}`}>{formatINR(x.balance)}</span>
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
                  <StatusBadge status={x.status} />
                  <span className="text-[14px] text-muted">{line.join(' · ')}</span>
                </div>
              </button>
              {x.balance > 0 && (
                <div className="grid grid-cols-2 gap-2 px-4 pb-3 pl-5">
                  <button type="button" onClick={() => void s.start('reminder', b.id)} className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl text-[15px] font-semibold ring-1 ring-line">
                    <BellRing size={17} /> {t.remind}
                  </button>
                  <button type="button" onClick={() => void s.start('payment', b.id)} className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl text-[15px] font-semibold text-brand-dark ring-1 ring-brand/40">
                    <IndianRupee size={17} /> {t.payment}
                  </button>
                </div>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}

function QuickBtn({ icon, label, onClick, testid }: { icon: React.ReactNode; label: string; onClick(): void; testid?: string }) {
  return (
    <button type="button" onClick={onClick} data-testid={testid}
      className="inline-flex min-h-11 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-white px-3.5 text-[14px] font-semibold text-brand-dark shadow-sm ring-1 ring-line">
      {icon}{label}
    </button>
  );
}
