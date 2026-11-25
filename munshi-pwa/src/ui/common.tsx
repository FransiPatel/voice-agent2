import { X } from 'lucide-react';
import type { ReactNode } from 'react';
import { t } from '../i18n';
import type { Lang } from '../domain/types';

export const cx = (...a: Array<string | false | null | undefined>) => a.filter(Boolean).join(' ');

export const btn = {
  primary: 'inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-brand px-4 text-[15px] font-semibold text-on-brand',
  secondary: 'inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-line bg-card px-3 text-[14px] font-semibold text-ink',
  soft: 'inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-brand-soft px-3 text-[14px] font-semibold text-brand-text',
  ghost: 'inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl px-3 text-[14px] font-semibold text-brand-text',
  wa: 'inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-wa px-4 text-[15px] font-semibold text-white'
};

/** Bottom sheet that stays inside the 420px app frame. */
export function Sheet({ title, lang, onClose, children, tall }: { title: string; lang: Lang; onClose(): void; children: ReactNode; tall?: boolean }) {
  return (
    <div className="absolute inset-0 z-40 flex items-end bg-black/45" onClick={onClose} data-testid="sheet">
      <div className={cx('sheet-in sheet-shadow flex w-full flex-col rounded-t-[22px] bg-app', tall ? 'h-[88%]' : 'max-h-[88%]')} onClick={e => e.stopPropagation()} role="dialog" aria-label={title}>
        <div className="mx-auto mt-2 h-1 w-10 rounded-full bg-line" />
        <div className="flex items-center justify-between gap-2 px-4 pb-1 pt-2">
          <h2 className="min-w-0 truncate text-[18px] font-semibold">{title}</h2>
          <button type="button" onClick={onClose} aria-label={t(lang, 'close')} className="grid size-11 shrink-0 place-items-center rounded-full bg-chip"><X size={18} /></button>
        </div>
        <div className="scroll-none min-h-0 flex-1 overflow-y-auto px-4 pb-6 pt-2">{children}</div>
      </div>
    </div>
  );
}

export const TAG_STYLE = { buyer: 'bg-brand-soft text-brand-text', amount: 'bg-gold-soft text-gold-ink', days: 'bg-blue-soft text-blue', date: 'bg-blue-soft text-blue' } as const;

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="block"><span className="mb-1 block text-[13px] font-semibold text-muted">{label}</span>{children}</label>;
}
export const inputCls = 'h-12 w-full rounded-xl border border-line bg-card px-3 text-[16px] text-ink placeholder:text-muted';
