import { useEffect, useRef, useState } from 'react';
import { BellRing, ChevronRight, IndianRupee, Keyboard, Lightbulb, ListChecks, Mic, PackagePlus, Send, Settings as Cog, Square } from 'lucide-react';
import { store, useStore } from '../store';
import { totals } from '../domain/rules';
import { fmtDate } from '../lib/dates';
import { inr } from '../lib/money';
import { LANGS, t } from '../i18n';
import type { SourceKind } from '../domain/types';
import { Conversation, Examples } from './Conversation';
import { Toast } from './Toast';
import { cx } from './common';

const APP_NAME: Record<SourceKind, string> = { tally: 'Tally', vyapar: 'Vyapar', mybillbook: 'myBillBook', khatabook: 'Khatabook', excel: 'Excel', notebook: '', sample: '' };

function Header() {
  const st = useStore(), lang = st.data.settings.lang;
  return (
    <header className="flex items-center gap-3 px-4 pb-2 pt-3">
      <span className="grid size-10 shrink-0 place-items-center rounded-full bg-brand text-[20px] font-bold text-on-brand" aria-hidden>મ</span>
      <div className="min-w-0 flex-1 leading-tight">
        <p className="truncate text-[18px] font-bold" data-testid="brand">{t(lang, 'brand')}</p>
        <p className="truncate text-[13px] text-muted" data-testid="business">{st.data.settings.businessName || t(lang, 'tagline')}</p>
      </div>
      <div role="group" aria-label={t(lang, 'setLang')} className="flex shrink-0 rounded-xl bg-chip p-0.5">
        {LANGS.map(l => <button key={l.id} type="button" aria-pressed={lang === l.id} data-testid={`lang-${l.id}`} onClick={() => store.setLang(l.id)} className={cx('h-10 min-w-10 rounded-[10px] px-2 text-[14px] font-semibold', lang === l.id ? 'bg-brand text-on-brand shadow-sm' : 'text-muted')}>{l.label}</button>)}
      </div>
      <button type="button" onClick={() => store.openSheet('settings')} aria-label={t(lang, 'settings')} data-testid="open-settings" className="grid size-11 shrink-0 place-items-center rounded-full bg-chip"><Cog size={19} /></button>
    </header>
  );
}

function Hero() {
  const st = useStore(), lang = st.data.settings.lang, tot = totals(st.data, st.today), src = st.data.source;
  const chip = !src ? '' : src.kind === 'sample' ? t(lang, 'srcSample') : src.kind === 'notebook' ? t(lang, 'srcNotebook') : t(lang, 'srcImported', { app: APP_NAME[src.kind], date: fmtDate(src.at, lang, false) });
  return (
    <section className="hero mx-4 rounded-[22px] p-4 text-white" data-testid="hero">
      <p className="text-[13px] text-white/75">{t(lang, 'heroLabel')}</p>
      <p className="tabular mt-0.5 text-[30px] font-bold leading-tight" data-testid="total">{inr(tot.total)}</p>
      <button type="button" onClick={() => store.startReimport()} data-testid="source-chip" className="mt-2 inline-flex max-w-full items-center gap-1 rounded-full bg-white/15 px-3 py-1 text-[12.5px] font-medium text-white">
        <span className="truncate">{chip}</span><ChevronRight size={14} className="shrink-0" />
      </button>
      <div className="mt-3 grid grid-cols-3 gap-2">
        <Stat label={t(lang, 'statLate')} value={inr(tot.late)} tone="late" testid="stat-late" />
        <Stat label={t(lang, 'statWeek')} value={inr(tot.week)} testid="stat-week" />
        <Stat label={t(lang, 'statPromise')} value={String(tot.promisesToday)} testid="stat-promise" />
      </div>
      <button type="button" onClick={() => store.openSheet('all')} data-testid="all-btn" className="mt-3 inline-flex min-h-11 items-center gap-1 rounded-xl border border-white/40 px-4 text-[14px] font-semibold text-white">{t(lang, 'allBtn')}<ChevronRight size={16} /></button>
    </section>
  );
}
function Stat({ label, value, tone, testid }: { label: string; value: string; tone?: 'late'; testid: string }) {
  return <div className="flex min-w-0 flex-col rounded-xl bg-white/10 px-2.5 py-2"><p className="text-[12px] leading-tight text-white/70">{label}</p><p className={cx('tabular mt-auto truncate pt-1 text-[15px] font-bold', tone === 'late' && 'text-[#FFB4AB]')} data-testid={testid}>{value}</p></div>;
}

function QuickActions() {
  const lang = useStore().data.settings.lang;
  const items = [
    { k: 'sale', icon: PackagePlus, label: t(lang, 'qSale'), run: () => store.openSheet('sale') },
    { k: 'pay', icon: IndianRupee, label: t(lang, 'qPay'), run: () => store.openSheet('pay') },
    { k: 'remind', icon: BellRing, label: t(lang, 'qRemind'), run: () => store.openSheet('remind') },
    { k: 'who', icon: ListChecks, label: t(lang, 'qWho'), run: () => store.tapWho() }
  ];
  return (
    <nav className="mx-4 mt-3 grid grid-cols-4 gap-2" aria-label="Quick actions">
      {items.map(({ k, icon: Icon, label, run }) => (
        <button key={k} type="button" onClick={run} data-testid={`quick-${k}`} className="flex min-h-[72px] flex-col items-center justify-center gap-1 rounded-[14px] border border-line bg-card px-1 py-2 text-center">
          <span className="grid size-9 place-items-center rounded-full bg-brand-soft text-brand-text"><Icon size={19} /></span>
          <span className="text-[12.5px] font-semibold leading-tight">{label}</span>
        </button>
      ))}
    </nav>
  );
}

function Dock() {
  const st = useStore(), lang = st.data.settings.lang; const [txt, setTxt] = useState(''); const input = useRef<HTMLInputElement>(null);
  useEffect(() => { if (st.typing) input.current?.focus(); }, [st.typing]);
  const submit = () => { const v = txt.trim(); if (!v) return; setTxt(''); void store.send(v, { via: 'typed' }); };
  return (
    <div className="pb-safe shrink-0 border-t border-line bg-app px-4 pt-2" data-testid="dock">
      {st.examplesOpen && <div className="scroll-none mb-2 max-h-40 overflow-y-auto rounded-xl bg-card p-3 border border-line"><Examples /></div>}
      {st.listening && <p className="mb-1 min-h-6 text-center text-[17px] font-semibold text-ink" data-testid="live-transcript">{st.interim || t(lang, 'listening')}</p>}
      {st.typing && (
        <form className="mb-2 flex gap-2" onSubmit={e => { e.preventDefault(); submit(); }}>
          <input ref={input} value={txt} onChange={e => setTxt(e.target.value)} placeholder={t(lang, 'typeHere')} aria-label={t(lang, 'typeHere')} data-testid="type-input" enterKeyHint="send"
            className="h-12 min-w-0 flex-1 rounded-xl border border-line bg-card px-3 text-[16px]" />
          <button type="submit" aria-label="Send" data-testid="type-send" className="grid size-12 shrink-0 place-items-center rounded-xl bg-brand text-on-brand"><Send size={19} /></button>
        </form>
      )}
      <div className="grid grid-cols-[1fr_auto_1fr] items-end">
        <DockBtn label={t(lang, 'dockWrite')} on={st.typing} onClick={() => store.setTyping(!st.typing)} testid="dock-type"><Keyboard size={20} /></DockBtn>
        <div className="flex flex-col items-center gap-1">
          <button type="button" onClick={() => store.micTap()} data-testid="mic" aria-label={t(lang, 'dockSpeak')} className={cx('grid size-[72px] place-items-center rounded-full bg-brand text-on-brand shadow-lg', st.listening && 'mic-live')}>{st.listening ? <Square size={26} fill="currentColor" /> : <Mic size={32} />}</button>
          <span className="text-[13px] font-semibold text-brand-text">{t(lang, 'dockSpeak')}</span>
        </div>
        <DockBtn label={t(lang, 'dockExamples')} on={st.examplesOpen} onClick={() => store.toggleExamples()} testid="dock-examples" right><Lightbulb size={20} /></DockBtn>
      </div>
    </div>
  );
}
function DockBtn({ label, on, onClick, children, testid, right }: { label: string; on: boolean; onClick(): void; children: React.ReactNode; testid: string; right?: boolean }) {
  return (
    <div className={cx('flex flex-col gap-1 pb-0.5', right ? 'items-end' : 'items-start')}>
      <button type="button" onClick={onClick} aria-pressed={on} data-testid={testid} aria-label={label} className={cx('grid size-11 place-items-center rounded-full border', on ? 'border-brand bg-brand-soft text-brand-text' : 'border-line bg-card')}>{children}</button>
      <span className="text-[12.5px] font-semibold text-muted">{label}</span>
    </div>
  );
}

export function Home() {
  const scroller = useRef<HTMLDivElement>(null);
  useEffect(() => { scroller.current?.scrollTo({ top: 0 }); }, []);
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div ref={scroller} className="scroll-none min-h-0 flex-1 overflow-y-auto pb-3 pt-safe">
        <Header />
        <Hero />
        <QuickActions />
        <div className="mt-4"><Conversation /></div>
      </div>
      <Toast />
      <Dock />
    </div>
  );
}
