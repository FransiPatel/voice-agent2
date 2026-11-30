import { useState, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { AlertTriangle, CalendarCheck, CheckCircle2, Circle, Clock, Delete, FileWarning, Check } from 'lucide-react';
import type { BuyerStatus } from '../domain/types';
import type { Transcript } from '../app/store';
import { groupIndian } from '../domain/money';
import { useT } from './useStore';

/* ---------------- status: colour + icon + text label ---------------- */

const STATUS_STYLE: Record<BuyerStatus, { cls: string; rail: string; Icon: typeof Circle }> = {
  'no-bills': { cls: 'bg-chip text-muted ring-line', rail: 'bg-muted/40', Icon: Circle },
  paid: { cls: 'bg-green-soft text-green-ink ring-green/30', rail: 'bg-green', Icon: CheckCircle2 },
  due: { cls: 'bg-chip text-muted ring-line', rail: 'bg-muted/40', Icon: Clock },
  overdue: { cls: 'bg-red-soft text-red-ink ring-red/30', rail: 'bg-red', Icon: AlertTriangle },
  promised: { cls: 'bg-blue-soft text-blue-ink ring-blue/30', rail: 'bg-blue', Icon: CalendarCheck },
  'promise-broken': { cls: 'bg-red-soft text-red-ink ring-red/30', rail: 'bg-red', Icon: AlertTriangle },
  'dispute-ready': { cls: 'bg-red-soft text-red-ink ring-red/30', rail: 'bg-red', Icon: FileWarning },
};
export const railClass = (s: BuyerStatus) => STATUS_STYLE[s].rail;

export function StatusBadge({ status, className = '' }: { status: BuyerStatus; className?: string }) {
  const t = useT();
  const { cls, Icon } = STATUS_STYLE[status];
  return (
    <span className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[13.5px] font-semibold ring-1 ${cls} ${className}`} data-status={status}>
      <Icon size={14} aria-hidden /> {t.status[status]}
    </span>
  );
}

/* ---------------- buttons ---------------- */

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & { tone?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'soft'; size?: 'md' | 'lg' | 'sm' };
export function Btn({ tone = 'secondary', size = 'md', className = '', children, ...rest }: BtnProps) {
  const tones = {
    primary: 'bg-ink text-white shadow-sm hover:bg-black active:scale-[0.98]',
    secondary: 'bg-card text-ink ring-1 ring-line hover:bg-chip active:scale-[0.98]',
    ghost: 'text-ink hover:bg-chip',
    danger: 'bg-red-soft text-red-ink ring-1 ring-red/30 hover:bg-red-soft/80',
    soft: 'bg-chip text-ink ring-1 ring-line hover:bg-line/40',
  }[tone];
  const sizes = { sm: 'min-h-10 px-3.5 text-sm', md: 'min-h-12 px-4 text-[15px]', lg: 'min-h-14 px-5 text-base' }[size];
  return (
    <button type="button" className={`inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition disabled:opacity-50 ${tones} ${sizes} ${className}`} {...rest}>
      {children}
    </button>
  );
}

export function StampBadge({ text = 'SEALED · ચુકતે' }: { text?: string }) {
  return <span className="stamp-settled" data-testid="stamp-settled">{text}</span>;
}

/* ---------------- keypad ---------------- */

export function Keypad({ onSubmit, label, suffix }: { onSubmit(n: number): void; label: string; suffix?: string }) {
  const t = useT();
  const [v, setV] = useState('');
  const press = (d: string) => setV(x => (x.length < 9 && !(x === '' && d === '0') ? x + d : x));
  const key = 'min-h-12 rounded-xl bg-card text-xl font-semibold ring-1 ring-line active:bg-brand-soft';
  return (
    <div className="space-y-2" aria-label={label}>
      <div className="flex min-h-14 items-center justify-end rounded-xl bg-paper px-4 text-3xl font-semibold tabular-nums ring-2 ring-brand" aria-live="polite">
        {suffix ? '' : '₹'}{v ? groupIndian(Number(v)) : '0'}{suffix ? ` ${suffix}` : ''}
      </div>
      <div className="grid grid-cols-3 gap-2">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map(d => <button key={d} type="button" className={key} onClick={() => press(d)}>{d}</button>)}
        <button type="button" className={`${key} grid place-items-center text-muted`} aria-label="Backspace" onClick={() => setV(x => x.slice(0, -1))}><Delete size={22} /></button>
        <button type="button" className={key} onClick={() => press('0')}>0</button>
        <button type="button" className={`${key} grid place-items-center bg-brand text-white ring-brand`} aria-label={t.keypadOk} disabled={!v} onClick={() => v && onSubmit(Number(v))}><Check size={26} /></button>
      </div>
    </div>
  );
}

/* ---------------- transcript with highlights + language tag ---------------- */

export function TranscriptView({ tr }: { tr: Transcript }) {
  const t = useT();
  const parts: ReactNode[] = [];
  let at = 0;
  tr.highlights.forEach((h, i) => {
    if (h.start > at) parts.push(tr.text.slice(at, h.start));
    parts.push(<mark key={i} className={`hl-${h.role} mark-pop bg-transparent`} style={{ animationDelay: `${180 + i * 90}ms` }} data-role={h.role}>{tr.text.slice(h.start, h.end)}</mark>);
    at = h.end;
  });
  if (at < tr.text.length) parts.push(tr.text.slice(at));
  const low = tr.confidence < 0.6;
  return (
    <div className="anim-rise rounded-xl bg-white/70 px-3 py-2 ring-1 ring-line" data-testid="transcript">
      <div className="mb-1 flex flex-wrap items-center gap-1.5 text-[12px] font-semibold text-muted">
        <span>{t.heard}</span>
        <span className="rounded bg-chip px-1.5 py-0.5 text-[11px] font-semibold text-ink" data-testid="lang-tag">
          {t.langTag[tr.language]}{tr.script === 'latin' && tr.language !== 'en' ? ` · ${t.scriptLatin}` : ''}{tr.guessed ? ' ?' : ''}
        </span>
        {low && <span className="rounded bg-gold-soft px-1.5 py-0.5 text-[11px] text-gold-ink normal-case tracking-normal">{t.lowConfidence}</span>}
      </div>
      <p className="text-[17px] leading-7">{parts}</p>
    </div>
  );
}

export function Wave() {
  return (
    <span className="wave inline-flex h-6 items-center gap-[3px]" aria-hidden>
      {Array.from({ length: 9 }, (_, i) => <i key={i} style={{ animationDelay: `${(i * 110) % 700}ms` }} />)}
    </span>
  );
}

export function SourceTag({ label }: { label: string }) {
  return <span className="inline-flex items-center rounded-md bg-chip px-1.5 py-0.5 text-[11px] font-semibold text-muted ring-1 ring-line">{label}</span>;
}
