import { useRef, useState } from 'react';
import { ArrowLeft, FileSpreadsheet, Loader2, Lock, Mic } from 'lucide-react';
import { store, useStore } from '../store';
import { inr } from '../lib/money';
import { LANGS, t } from '../i18n';
import type { SourceKind } from '../domain/types';
import type { ImportResult } from '../import/types';
import { btn, cx } from './common';

interface Tile { kind: SourceKind; name: string; desc: string; color: string; initial: string }

type Step =
  | { s: 'pick' }
  | { s: 'howto'; kind: SourceKind }
  | { s: 'reading' }
  | { s: 'preview'; kind: SourceKind; res: Extract<ImportResult, { ok: true }> }
  | { s: 'fail'; kind: SourceKind; reason: 'unreadable' | 'format' }
  | { s: 'notebook' };

export function Onboarding() {
  const st = useStore(), lang = st.data.settings.lang; const [step, setStep] = useState<Step>({ s: 'pick' }); const file = useRef<HTMLInputElement>(null); const pending = useRef<SourceKind>('excel');
  const tiles: Tile[] = [
    { kind: 'tally', name: 'Tally', desc: t(lang, 'descTally'), color: '#1D4ED8', initial: 'T' },
    { kind: 'vyapar', name: 'Vyapar', desc: t(lang, 'descBilling'), color: '#DC2626', initial: 'V' },
    { kind: 'mybillbook', name: 'myBillBook', desc: t(lang, 'descBilling'), color: '#7C3AED', initial: 'm' },
    { kind: 'khatabook', name: 'Khatabook', desc: t(lang, 'descKhata'), color: '#059669', initial: 'K' },
    { kind: 'excel', name: t(lang, 'nameExcel'), desc: t(lang, 'descExcel'), color: '#15803D', initial: 'X' },
    { kind: 'notebook', name: t(lang, 'nameNotebook'), desc: t(lang, 'descNotebook'), color: '#D97706', initial: 'ન' }
  ];
  const pick = (k: SourceKind) => { if (k === 'notebook') setStep({ s: 'notebook' }); else if (k === 'excel') { pending.current = 'excel'; file.current?.click(); } else setStep({ s: 'howto', kind: k }); };
  const chooseFile = (kind: SourceKind) => { pending.current = kind; file.current?.click(); };
  const onFile = async (f: File | undefined) => {
    if (!f) return; const kind = pending.current; setStep({ s: 'reading' });
    try {
      const { parseWorkbook } = await import('../import/importer');
      const res = parseWorkbook(await f.arrayBuffer(), st.today, f.name);
      if (res.ok) setStep({ s: 'preview', kind, res }); else setStep({ s: 'fail', kind, reason: res.reason === 'unreadable' ? 'unreadable' : 'format' });
    } catch { setStep({ s: 'fail', kind, reason: 'unreadable' }); }
    if (file.current) file.current.value = '';
  };
  const canBack = !!st.data.source;
  return (
    <div className="flex h-full flex-col overflow-y-auto px-4 pb-6 pt-safe scroll-none" data-testid="onboarding">
      <div className="flex items-center justify-between gap-2 pb-2 pt-4">
        <div className="flex items-center gap-2">
          {(step.s !== 'pick' || canBack) && <button type="button" aria-label={t(lang, 'back')} className="grid size-11 place-items-center rounded-full bg-chip" onClick={() => (step.s === 'pick' ? store.cancelReimport() : setStep({ s: 'pick' }))} data-testid="onb-back"><ArrowLeft size={19} /></button>}
          <span className="grid size-10 place-items-center rounded-full bg-brand text-[20px] font-bold text-on-brand">મ</span>
          <b className="text-[18px]">{t(lang, 'brand')}</b>
        </div>
        <div role="group" aria-label="language" className="flex rounded-xl bg-chip p-0.5">
          {LANGS.map(l => <button key={l.id} type="button" aria-pressed={lang === l.id} data-testid={`lang-${l.id}`} onClick={() => store.setLang(l.id)} className={cx('h-10 min-w-10 rounded-[10px] px-2 text-[14px] font-semibold', lang === l.id ? 'bg-brand text-on-brand shadow-sm' : 'text-muted')}>{l.label}</button>)}
        </div>
      </div>
      <input ref={file} type="file" accept=".xlsx,.xls,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel" className="hidden" onChange={e => void onFile(e.target.files?.[0])} data-testid="file-input" />

      {step.s === 'pick' && (
        <>
          <h1 className="mt-3 text-[22px] font-bold leading-snug" data-testid="onb-title">{t(lang, 'onbTitle')}</h1>
          <p className="mt-1 text-[14px] text-muted">{t(lang, 'onbSub')}</p>
          <div className="mt-4 grid grid-cols-2 gap-3">
            {tiles.map(x => (
              <button key={x.kind} type="button" onClick={() => pick(x.kind)} data-testid={`tile-${x.kind}`} className="flex min-h-[108px] flex-col items-start gap-2 rounded-[14px] border border-line bg-card p-3 text-left">
                <span className="grid size-10 place-items-center rounded-xl text-[19px] font-bold text-white" style={{ background: x.color }} aria-hidden>{x.initial}</span>
                <span className="min-w-0"><b className="block truncate text-[15.5px]">{x.name}</b><span className="block text-[13px] leading-snug text-muted">{x.desc}</span></span>
              </button>
            ))}
          </div>
          <button type="button" onClick={() => store.useSample()} className={btn.secondary + ' mt-4 !h-12 w-full'} data-testid="try-sample">{t(lang, 'trySample')}</button>
          <p className="mt-3 flex items-start gap-1.5 text-[12.5px] text-muted"><Lock size={14} className="mt-0.5 shrink-0" />{t(lang, 'privacy')}</p>
          <p className="mt-4 text-[13px] leading-relaxed text-muted" data-testid="onb-intro">{t(lang, 'intro')}</p>
        </>
      )}

      {step.s === 'howto' && (
        <div className="mt-4 space-y-4" data-testid="howto">
          <div className="rounded-[14px] border border-line bg-card p-4">
            <p className="text-[13px] font-semibold text-muted">{t(lang, 'howTitle')}</p>
            <p className="mt-1 text-[15px]">{t(lang, step.kind === 'tally' ? 'howTally' : 'howOther')}</p>
          </div>
          <button type="button" onClick={() => chooseFile(step.kind)} className={btn.primary + ' w-full'} data-testid="choose-file"><FileSpreadsheet size={19} />{t(lang, 'chooseFile')}</button>
          <button type="button" onClick={() => setStep({ s: 'pick' })} className={btn.ghost + ' w-full'}>{t(lang, 'back')}</button>
          <p className="flex items-start gap-1.5 text-[12.5px] text-muted"><Lock size={14} className="mt-0.5 shrink-0" />{t(lang, 'privacy')}</p>
        </div>
      )}

      {step.s === 'reading' && <div className="mt-16 flex flex-col items-center gap-3 text-muted" data-testid="reading"><Loader2 className="animate-spin" size={30} /><p>{t(lang, 'reading')}</p></div>}

      {step.s === 'preview' && (
        <div className="mt-4 space-y-3" data-testid="preview">
          <h1 className="text-[20px] font-bold leading-snug" data-testid="preview-title">{t(lang, 'foundN', { n: step.res.buyers.length, total: inr(step.res.buyers.reduce((a, b) => a + b.bills.reduce((x, y) => x + Math.round(y.amount), 0), 0)) })}</h1>
          <div className="space-y-2">
            {step.res.buyers.slice(0, 4).map(b => (
              <div key={b.name} className="flex items-center justify-between gap-3 rounded-[14px] border border-line bg-card px-3 py-2.5" data-testid="preview-buyer">
                <span className="min-w-0 truncate text-[15.5px] font-semibold">{b.name}</span>
                <span className="tabular shrink-0 text-[16px] font-bold">{inr(b.bills.reduce((s, x) => s + Math.round(x.amount), 0))}</span>
              </div>
            ))}
            {step.res.buyers.length > 4 && <p className="text-[13px] text-muted">+ {step.res.buyers.length - 4}</p>}
          </div>
          <button type="button" className={btn.primary + ' w-full'} onClick={() => store.confirmImport(step.res, step.kind)} data-testid="preview-start">{t(lang, 'startBtn')}</button>
          <button type="button" className={btn.ghost + ' w-full'} onClick={() => chooseFile(step.kind)}>{t(lang, 'tryAnother')}</button>
        </div>
      )}

      {step.s === 'fail' && (
        <div className="mt-6 space-y-3" data-testid="import-fail">
          <p className="rounded-[14px] bg-gold-soft p-4 text-[15px] text-gold-ink">{t(lang, step.reason === 'unreadable' ? 'importUnreadable' : 'importFail')}</p>
          <button type="button" className={btn.primary + ' w-full'} onClick={() => chooseFile(step.kind)} data-testid="try-another">{t(lang, 'tryAnother')}</button>
          <button type="button" className={btn.secondary + ' w-full'} onClick={() => store.useSample()}>{t(lang, 'trySample')}</button>
        </div>
      )}

      {step.s === 'notebook' && (
        <div className="mt-6 space-y-4" data-testid="notebook">
          <div className="flex gap-3 rounded-[14px] border border-line bg-card p-4"><span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand-text"><Mic size={20} /></span><p className="text-[15.5px]">{t(lang, 'notebookNote')}</p></div>
          <button type="button" className={btn.primary + ' w-full'} onClick={() => store.startNotebook()} data-testid="notebook-go">{t(lang, 'notebookGo')}</button>
        </div>
      )}
    </div>
  );
}
