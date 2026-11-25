import { Bell, Check, FileText } from 'lucide-react';
import { useStore, store } from '../store';
import { viewOf, type BadgeKind } from '../domain/rules';
import { diffDays, fmtDate } from '../lib/dates';
import { inr } from '../lib/money';
import { t } from '../i18n';
import { cx } from './common';

const BADGE: Record<BadgeKind, { rail: string; chip: string }> = {
  broken: { rail: 'bg-red', chip: 'bg-red-soft text-red' },
  promise: { rail: 'bg-gold', chip: 'bg-gold-soft text-gold-ink' },
  late: { rail: 'bg-red', chip: 'bg-red-soft text-red' },
  soon: { rail: 'bg-muted/50', chip: 'bg-chip text-muted' },
  paid: { rail: 'bg-green', chip: 'bg-green-soft text-green' }
};

/** One buyer: name + amount, ONE status badge (by priority) with a short muted line, then action buttons. */
export function BuyerCard({ id, compact, actions = true, onAfter }: { id: string; compact?: boolean; actions?: boolean; onAfter?: () => void }) {
  const st = useStore(), lang = st.data.settings.lang;
  const v = viewOf(st.data, id, st.today); if (!v) return null;
  const glow = (st.glow[id] ?? 0) > Date.now();
  const kind = v.badge;
  const label = kind === 'broken' ? (v.broken === 1 ? t(lang, 'bBroken1') : t(lang, 'bBrokenN', { n: v.broken }))
    : kind === 'promise' ? t(lang, 'bPromise', { date: fmtDate(v.promise!.promisedDate, lang) })
    : kind === 'late' ? t(lang, 'bLate', { n: v.late })
    : kind === 'paid' ? t(lang, 'bPaid')
    : (() => { const n = v.nextDue ? diffDays(v.nextDue, st.today) : 0; return n <= 0 ? t(lang, 'bToday') : t(lang, 'bSoon', { n }); })();
  const muted = kind !== 'late' && kind !== 'paid' && v.late > 0 ? t(lang, 'bLate', { n: v.late }) : kind !== 'paid' && v.lastReminder ? t(lang, 'bLastRem', { date: fmtDate(v.lastReminder, lang, false) }) : '';
  const run = (fn: () => void) => () => { fn(); onAfter?.(); };
  return (
    <article data-buyer={id} data-testid={`buyer-${id}`} className={cx('relative overflow-hidden rounded-[14px] border border-line bg-card py-3 pl-4 pr-3', glow && 'glow')}>
      <span className={cx('absolute inset-y-0 left-0 w-1', BADGE[kind].rail)} aria-hidden />
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="min-w-0 flex-1 truncate text-[15.5px] font-semibold">{v.buyer.name}</h3>
        <span className={cx('tabular shrink-0 text-[16px] font-bold', v.late > 0 && v.balance > 0 && 'text-red')} data-testid="amount">{inr(v.balance)}</span>
      </div>
      <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
        <span className={cx('inline-flex items-center rounded-full px-2 py-0.5 text-[12.5px] font-semibold', BADGE[kind].chip)} data-testid="badge">{label}</span>
        {muted && <span className="text-[13px] text-muted">{muted}</span>}
      </div>
      {actions && !compact && (
        <div className="mt-2.5 flex flex-wrap gap-2">
          {v.balance > 0 && <button type="button" className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-line px-3 text-[14px] font-semibold" onClick={run(() => store.startFlow('remind', null, { buyerId: id }))}><Bell size={16} />{t(lang, 'bRemind')}</button>}
          {v.balance > 0 && <button type="button" className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-green-soft px-3 text-[14px] font-semibold text-green" onClick={run(() => store.startFlow('payment', null, { buyerId: id }))}><Check size={16} />{t(lang, 'bPaidBtn')}</button>}
          {v.broken >= 2 && <button type="button" className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-red/40 px-3 text-[14px] font-semibold text-red" onClick={run(() => store.openEvidence(id))}><FileText size={16} />{t(lang, 'bEvidence')}</button>}
        </div>
      )}
    </article>
  );
}
