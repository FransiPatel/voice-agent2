import { CalendarPlus, Pause, Play, RotateCcw, SkipForward } from 'lucide-react';
import { formatINR } from '../domain/money';
import { fullDate } from '../app/i18n';
import type { ChangeEntry, Value } from '../app/changes';
import { DEMO_STEPS } from '../app/demo';
import { useAppState, useStore, useT } from './useStore';

const panel = 'rounded-2xl bg-card p-4 ring-1 ring-line';
const smallBtn = 'inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-chip px-3 font-semibold text-ink ring-1 ring-line';

/** Guided demo + clock controls. */
export function DemoPanel({ onOpenDesign }: { onOpenDesign?(): void } = {}) {
  const s = useStore(); const st = useAppState(); const t = useT();
  const d = st.demo;
  const playing = d.running && !d.paused;
  return (
    <section className={panel} data-testid="demo-panel">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-[13px] font-semibold text-muted">Demo clock</p>
          <p className="text-[18px] font-semibold" data-testid="demo-date">{fullDate(st.data.today, 'en')}</p>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={() => void s.advanceDay()} className={smallBtn} data-testid="plus-day"><CalendarPlus size={16} />{t.plusDay}</button>
          <button type="button" onClick={() => void s.reset()} className={smallBtn}><RotateCcw size={16} />{t.reset}</button>
          {onOpenDesign && (
            <button type="button" onClick={onOpenDesign} className={`${smallBtn} !bg-kesar-soft !text-kesar-ink ring-kesar/40`} data-testid="open-design-system">
              Design System
            </button>
          )}
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        {playing
          ? <button type="button" onClick={() => s.pauseDemo()} className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-brand px-4 font-bold text-white"><Pause size={18} />Pause</button>
          : <button type="button" onClick={() => void s.playDemo()} className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-brand px-4 font-bold text-white" data-testid="play-demo"><Play size={18} />{d.running ? 'Resume' : 'Play guided demo'}</button>}
        <button type="button" onClick={() => void s.nextDemo()} disabled={d.busy} className={`${smallBtn} !min-h-12 px-4 disabled:opacity-50`} data-testid="next-demo"><SkipForward size={18} />Next</button>
      </div>
      {d.running && (
        <ol className="mt-3 space-y-1.5">
          {DEMO_STEPS.map((step, i) => {
            const cur = i === d.step && d.busy, done = i < d.step, next = i === d.step && !d.busy;
            return (
              <li key={i} className={`rounded-xl px-3 py-2 text-[13px] ${cur ? 'bg-gold-soft ring-1 ring-gold' : next ? 'ring-1 ring-line' : ''}`}>
                <p className={`font-semibold ${done ? 'text-green' : cur ? 'text-gold-ink' : 'text-ink'}`}>{done ? '✓' : `${i + 1}.`} {step.title}</p>
                {(cur || next) && <p className="mt-0.5 text-muted">{step.does}</p>}
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}

const FIELD: Record<string, string> = {
  amount: 'Amount', billDate: 'Bill date', creditDays: 'Credit days', dueDate: 'Due', date: 'Date', appliedTo: 'Applied to', promisedDate: 'Promised for',
  quote: 'Buyer said', followUp: 'Follow-up', channel: 'Channel', language: 'Language', reply: 'Reply', balance: 'Balance', status: 'Status', daysLate: 'Days late',
  reminderLang: 'Reminder language', phone: 'Phone', today: 'Today',
};
const ACTION: Record<ChangeEntry['action'], string> = {
  sale: 'Sale recorded', payment: 'Payment recorded', promise: 'Promise saved', reminder: 'Reminder logged', import: 'Bills imported', undo: 'Undo',
  day: 'Clock moved +1 day', reset: 'Demo data reset', buyerLang: 'Reminder language changed', buyerPhone: 'Phone changed', business: 'Owner details changed',
};
const VIA: Record<ChangeEntry['via'], string> = { voice: 'by voice', typed: 'typed', tap: 'by tap', demo: 'guided demo (voice)', system: 'automatic' };

function fmtValue(v: Value, statusLabel: (s: string) => string): string {
  switch (v.kind) {
    case 'none': return '—';
    case 'money': return formatINR(v.v);
    case 'date': return fullDate(v.v, 'en');
    case 'number': return String(v.v);
    case 'status': return statusLabel(v.v);
    case 'text': return v.v === 'hi' ? 'Hindi' : v.v === 'gu' ? 'Gujarati' : v.v === 'en' ? 'English' : v.v;
  }
}

/** "What changed": records each action created or updated. */
export function ChangesPanel() {
  const st = useAppState();
  const en = { 'no-bills': 'No bills', paid: 'Paid', due: 'Due', overdue: 'Overdue', promised: 'Promised', 'promise-broken': 'Promise broken', 'dispute-ready': 'Dispute ready' } as Record<string, string>;
  const opCls = { created: 'bg-green-soft text-green', updated: 'bg-violet-soft text-violet', deleted: 'bg-red-soft text-red' };
  return (
    <section className={panel} data-testid="changes">
      <h2 className="mb-2 text-[18px] font-semibold">What changed</h2>
      {!st.changes.length && <p className="text-[14px] text-muted">Nothing yet. Speak, type or tap on the phone — every record DueNote creates or updates appears here.</p>}
      <ol className="space-y-3">
        {st.changes.map(c => (
          <li key={c.id} className="rounded-xl bg-paper p-3 ring-1 ring-line">
            <p className="text-[14px] font-semibold text-gold-ink">{ACTION[c.action]}{c.detail && c.action !== 'undo' ? ` · ${c.detail}` : ''} <span className="font-normal text-muted">· {VIA[c.via]} · {fullDate(c.date, 'en')}</span></p>
            <ul className="mt-2 space-y-2">
              {c.records.map((r, i) => (
                <li key={i}>
                  <p className="flex flex-wrap items-center gap-1.5 text-[13px]">
                    <span className={`rounded px-1.5 py-0.5 text-[11px] font-bold ${opCls[r.op]}`}>{r.op[0].toUpperCase() + r.op.slice(1)}</span>
                    <span className="font-semibold">{r.entity}</span><span className="text-muted">{r.title}</span>
                    {r.source && !['voice', 'manual', 'seed'].includes(r.source) && <span className="rounded bg-chip px-1.5 py-0.5 text-[11px] text-muted">From {r.source[0].toUpperCase() + r.source.slice(1)}</span>}
                  </p>
                  {r.fields.length > 0 && (
                    <dl className="mt-1 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 pl-1 text-[12.5px]">
                      {r.fields.map(f => (
                        <div key={f.field} className="contents">
                          <dt className="text-muted">{FIELD[f.field] ?? f.field}</dt>
                          <dd className="min-w-0 break-words">
                            {r.op === 'updated' && <><span className="text-muted">{fmtValue(f.before, s => en[s])}</span> → </>}
                            <span className="font-semibold">{fmtValue(f.after, s => en[s])}</span>
                          </dd>
                        </div>
                      ))}
                    </dl>
                  )}
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ol>
    </section>
  );
}
