import { useContext, useEffect, useRef, useState } from 'react';
import { BellRing, Check, ChevronDown, Download, FileText, IndianRupee, ListChecks, PackagePlus, PanelRightOpen, Settings, Upload, X } from 'lucide-react';
import { addDays, diffDays } from '../../domain/dates';
import { formatINR } from '../../domain/money';
import { homeStats, openBillsOf, sortForHome, timeline, totals, type BuyerSummary } from '../../domain/rules';
import type { AppData, Lang } from '../../domain/types';
import { shortDate, type Strings } from '../../app/i18n';
import { useAppState, useStore, useT } from '../useStore';
import { DemoDrawerContext } from '../demoDrawer';

/** Each language is written in its own script. */
export const LANG_NAME: Record<Lang, string> = { gu: 'ગુજરાતી', hi: 'हिंदी', en: 'English' };
const LANG_ORDER: Lang[] = ['gu', 'hi', 'en'];

/* ---------------- header ---------------- */

/** Shows the current language in full; tapping opens a small menu with all three. */
function LanguageMenu() {
  const s = useStore(); const t = useT(); const lang = useAppState().data.settings.uiLang;
  const [open, setOpen] = useState(false); const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: Event) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', away); document.addEventListener('touchstart', away); document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', away); document.removeEventListener('touchstart', away); document.removeEventListener('keydown', esc); };
  }, [open]);
  return (
    <div ref={box} className="relative shrink-0">
      <button type="button" onClick={() => setOpen(o => !o)} aria-haspopup="menu" aria-expanded={open} aria-label={t.languageLabel} data-testid="lang-button"
        className="inline-flex h-10 items-center gap-1 rounded-xl bg-chip pl-3 pr-2 text-[14px] font-semibold text-ink ring-1 ring-line">
        {LANG_NAME[lang]}<ChevronDown size={16} className={`transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div role="menu" className="absolute right-0 top-11 z-30 w-40 rounded-xl bg-card p-1 shadow-lg ring-1 ring-line" data-testid="lang-menu">
          {LANG_ORDER.map(l => (
            <button key={l} type="button" role="menuitemradio" aria-checked={lang === l} data-testid={`lang-${l}`} onClick={() => { s.setUiLang(l); setOpen(false); }}
              className={`flex min-h-11 w-full items-center justify-between rounded-lg px-3 text-left text-[15px] font-semibold ${lang === l ? 'bg-brand-soft text-brand-dark' : 'text-ink'}`}>
              {LANG_NAME[l]}{lang === l && <Check size={16} />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function Header({ onSettings }: { onSettings(): void }) {
  const t = useT();
  return (
    <header className="sticky top-0 z-20 -mx-4 grid grid-cols-[auto_1fr_auto] items-center gap-x-3 bg-paper/95 px-4 pb-2 pt-2 backdrop-blur" data-testid="header">
      <span className="row-span-2 grid size-10 shrink-0 place-items-center self-center rounded-full bg-brand text-[20px] font-bold text-white" aria-hidden>D</span>
      <h1 className="truncate text-[17px] font-semibold leading-tight" data-testid="brand">{t.appName}</h1>
      <div className="flex items-center gap-2">
        <LanguageMenu />
        <button type="button" onClick={onSettings} aria-label={t.settings} data-testid="open-settings" className="grid size-10 shrink-0 place-items-center rounded-full bg-chip text-ink ring-1 ring-line"><Settings size={18} /></button>
      </div>
      <p className="col-span-2 truncate text-[12.5px] leading-tight text-muted" data-testid="tagline">{t.tagline}</p>
    </header>
  );
}

/* ---------------- hero + filter tiles ---------------- */

type Filter = 'all' | 'late' | 'week' | 'promises' | 'today' | 'paid';

function Tile({ label, value, tone, active, onClick, testid }: { label: string; value: string; tone?: 'late'; active: boolean; onClick(): void; testid: string }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={active} data-testid={testid}
      className={`flex min-h-[58px] min-w-0 flex-col rounded-xl px-2 py-2 text-left ${active ? 'bg-white/30 ring-2 ring-white' : 'bg-white/15'}`}>
      <span className="whitespace-nowrap text-[11.5px] leading-tight text-white/90">{label}</span>
      <span className={`mt-auto truncate pt-1 text-[15px] font-bold tabular-nums ${tone === 'late' ? 'text-red-soft' : 'text-white'}`}>{value}</span>
    </button>
  );
}

function Hero({ filter, setFilter }: { filter: Filter; setFilter(f: Filter): void }) {
  const st = useAppState(); const t = useT(); const { data } = st; const lang = data.settings.uiLang;
  const tot = totals(data), hs = homeStats(data);
  const pick = (f: Filter) => setFilter(filter === f ? 'all' : f);
  return (
    <section className="hero rounded-[22px] p-4 text-white" data-testid="hero">
      <div className="flex items-baseline justify-between gap-2">
        <p className="text-[13px] text-white/85">{t.owedLabel}</p>
        <p className="truncate text-[12.5px] text-white/75" data-testid="today">{shortDate(data.today, lang)}</p>
      </div>
      <p className="mt-0.5 text-[30px] font-bold leading-tight tabular-nums" data-testid="total-due">{formatINR(tot.due)}</p>
      <div className="mt-3 grid grid-cols-3 gap-1.5">
        <Tile label={t.statLate} value={formatINR(hs.late)} tone="late" active={filter === 'late'} onClick={() => pick('late')} testid="stat-late" />
        <Tile label={t.statWeek} value={formatINR(hs.thisWeek)} active={filter === 'week'} onClick={() => pick('week')} testid="stat-week" />
        <Tile label={t.statPromises} value={String(hs.promisesToday)} active={filter === 'today'} onClick={() => pick('today')} testid="stat-promises" />
      </div>
    </section>
  );
}

/* ---------------- quick actions: 4 equal tiles, one-line labels ---------------- */

function QuickActions() {
  const s = useStore(); const t = useT();
  const items = [
    { k: 'sale', Icon: PackagePlus, label: t.qSale, run: () => void s.start('sale') },
    { k: 'payment', Icon: IndianRupee, label: t.qPay, run: () => void s.start('payment') },
    { k: 'reminder', Icon: BellRing, label: t.qRemind, run: () => void s.start('reminder') },
    { k: 'who', Icon: ListChecks, label: t.qWho, run: () => void s.askPending() },
  ];
  return (
    <nav className="grid grid-cols-4 gap-2" aria-label={t.qMark} data-testid="quick-actions">
      {items.map(({ k, Icon, label, run }) => (
        <button key={k} type="button" onClick={run} data-testid={`quick-${k}`}
          className="flex h-[72px] min-w-0 flex-col items-center justify-center gap-1 rounded-[14px] bg-card px-1 ring-1 ring-line">
          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-brand-soft text-brand"><Icon size={19} /></span>
          <span className="w-full whitespace-nowrap text-center text-[12.5px] font-semibold leading-none">{label}</span>
        </button>
      ))}
    </nav>
  );
}

/* ---------------- buyer cards: ONE badge, chosen by priority ---------------- */

type Kind = 'broken' | 'promise' | 'late' | 'soon' | 'paid';
const KIND_STYLE: Record<Kind, { rail: string; chip: string }> = {
  broken: { rail: 'bg-red', chip: 'bg-red-soft text-red' },
  promise: { rail: 'bg-gold', chip: 'bg-gold-soft text-gold-ink' },
  late: { rail: 'bg-red', chip: 'bg-red-soft text-red' },
  soon: { rail: 'bg-muted/40', chip: 'bg-chip text-muted' },
  paid: { rail: 'bg-green', chip: 'bg-green-soft text-green' },
};

/** "N broken promises" (red) > "promised <date>" (marigold) > "N days late" (red) > "in N days" (grey) > "paid" (green). */
function badgeOf(x: BuyerSummary, t: Strings, lang: Lang, today: string): { kind: Kind; label: string; muted: string } {
  const due = x.nextDue ? t.dueOn(shortDate(x.nextDue, lang)) : '';
  if (x.balance <= 0) return { kind: 'paid', label: x.status === 'no-bills' ? t.nothingYet : t.badgePaid, muted: '' };
  if (x.brokenPromises > 0) return { kind: 'broken', label: t.brokenN(x.brokenPromises), muted: x.daysOverdue > 0 ? t.daysLate(x.daysOverdue) : due };
  if (x.openPromise) return { kind: 'promise', label: t.promisedFor(shortDate(x.openPromise.promisedDate, lang)), muted: x.daysOverdue > 0 ? t.daysLate(x.daysOverdue) : due };
  if (x.daysOverdue > 0) return { kind: 'late', label: t.daysLate(x.daysOverdue), muted: due };
  return { kind: 'soon', label: t.badgeInDays(x.nextDue ? diffDays(x.nextDue, today) : 0), muted: due };
}

/** Remind (filled teal) · Payment (outlined teal) · Evidence file (outlined red, only after 2 broken promises). */
function BuyerActions({ x, onDone }: { x: BuyerSummary; onDone?: () => void }) {
  const s = useStore(); const t = useT(); const id = x.buyer.id;
  const go = (fn: () => void) => () => { onDone?.(); fn(); };
  if (x.balance <= 0) return null;
  return (
    <div className="flex flex-wrap gap-2">
      <button type="button" onClick={go(() => void s.start('reminder', id))} data-testid="act-remind" className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-brand px-3.5 text-[14px] font-semibold text-white active:bg-brand-dark"><BellRing size={16} />{t.remind}</button>
      <button type="button" onClick={go(() => void s.start('payment', id))} data-testid="act-payment" className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-brand bg-card px-3.5 text-[14px] font-semibold text-brand"><Check size={16} />{t.payment}</button>
      {x.brokenPromises >= 2 && <button type="button" onClick={go(() => s.openDispute(id))} data-testid="act-evidence" className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-red bg-card px-3.5 text-[14px] font-semibold text-red"><FileText size={16} />{t.evidenceFile}</button>}
    </div>
  );
}

function BuyerCard({ x, hl, onOpen }: { x: BuyerSummary; hl: boolean; onOpen(id: string): void }) {
  const t = useT(); const { data } = useAppState(); const lang = data.settings.uiLang;
  const b = x.buyer; const bd = badgeOf(x, t, lang, data.today); const st = KIND_STYLE[bd.kind];
  return (
    <article data-buyer={b.id} data-highlighted={hl || undefined} data-testid={`buyer-${b.id}`}
      className={`relative overflow-hidden rounded-[14px] bg-card py-3 pl-4 pr-3 ring-1 ring-line ${hl ? 'glow ring-2 !ring-gold' : ''}`}>
      <span className={`absolute inset-y-0 left-0 w-1 ${st.rail}`} aria-hidden />
      <button type="button" onClick={() => onOpen(b.id)} className="mb-2.5 block w-full text-left" data-testid="open-sheet">
        <div className="flex items-baseline justify-between gap-3">
          <h3 className="min-w-0 flex-1 truncate text-[15.5px] font-semibold">{b.name}</h3>
          <span className={`shrink-0 text-[16px] font-bold tabular-nums ${x.daysOverdue > 0 && x.balance > 0 ? 'text-red' : ''}`}>{formatINR(x.balance)}</span>
        </div>
        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[12.5px] font-semibold ${st.chip}`} data-testid="badge" data-kind={bd.kind}>{bd.label}</span>
          {bd.muted && <span className="text-[13px] text-muted">{bd.muted}</span>}
        </div>
      </button>
      <BuyerActions x={x} />
    </article>
  );
}

function PaidRow({ x, hl, onOpen }: { x: BuyerSummary; hl: boolean; onOpen(id: string): void }) {
  const t = useT(); const { data } = useAppState(); const lang = data.settings.uiLang; const bd = badgeOf(x, t, lang, data.today);
  return (
    <button type="button" onClick={() => onOpen(x.buyer.id)} data-buyer={x.buyer.id} data-testid={`buyer-${x.buyer.id}`}
      className={`relative flex min-h-12 items-center justify-between gap-3 overflow-hidden rounded-[14px] bg-card py-2 pl-4 pr-3 text-left ring-1 ring-line ${hl ? 'glow ring-2 !ring-gold' : ''}`}>
      <span className="absolute inset-y-0 left-0 w-1 bg-green" aria-hidden />
      <span className="min-w-0 truncate text-[15.5px] font-semibold">{x.buyer.name}</span>
      <span className="flex shrink-0 items-center gap-2"><span className="rounded-full bg-green-soft px-2 py-0.5 text-[12.5px] font-semibold text-green">{bd.label}</span><span className="text-[16px] font-bold tabular-nums">{formatINR(0)}</span></span>
    </button>
  );
}

/* ---------------- buyer sheet: dated timeline + the same buttons ---------------- */

const DOT: Record<string, string> = { bill: 'bg-brand', payment: 'bg-green', reminder: 'bg-muted', promise: 'bg-gold', 'promise-broken': 'bg-red', 'promise-kept': 'bg-green' };

function BuyerSheet({ x, onClose }: { x: BuyerSummary; onClose(): void }) {
  const s = useStore(); const st = useAppState(); const t = useT(); const { data } = st; const lang = data.settings.uiLang;
  const bd = badgeOf(x, t, lang, data.today); const ks = KIND_STYLE[bd.kind];
  const ev = timeline(data, x.buyer.id);
  const text = (e: (typeof ev)[number]) => e.kind === 'bill' ? t.ev.bill(formatINR(e.amount!), e.detail!) : e.kind === 'payment' ? t.ev.payment(formatINR(e.amount!))
    : e.kind === 'reminder' ? t.ev.reminder(t.channel[e.detail as 'whatsapp' | 'call']) : e.kind === 'promise' ? t.ev.promise(e.detail ?? '') : t.ev[e.kind];
  return (
    <div className="absolute inset-0 z-40 flex items-end bg-black/40" onClick={onClose} data-testid="buyer-sheet">
      <div className="flex max-h-[82%] w-full flex-col rounded-t-[22px] bg-paper shadow-2xl" onClick={e => e.stopPropagation()} role="dialog" aria-label={x.buyer.name}>
        <div className="mx-auto mt-2 h-1 w-10 rounded-full bg-line" />
        <div className="flex items-start justify-between gap-3 px-4 pb-2 pt-3">
          <div className="min-w-0">
            <h2 className="truncate text-[18px] font-semibold">{x.buyer.name}</h2>
            <span className={`mt-1 inline-flex items-center rounded-full px-2 py-0.5 text-[12.5px] font-semibold ${ks.chip}`}>{bd.label}</span>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <span className={`text-[18px] font-bold tabular-nums ${x.daysOverdue > 0 && x.balance > 0 ? 'text-red' : ''}`}>{formatINR(x.balance)}</span>
            <button type="button" onClick={onClose} aria-label={t.close} className="grid size-11 place-items-center rounded-full bg-chip"><X size={18} /></button>
          </div>
        </div>
        <div className="px-4 pb-3"><BuyerActions x={x} onDone={onClose} /></div>
        <div className="scroll-thin min-h-0 flex-1 overflow-y-auto px-4 pb-4">
          <h3 className="mb-2 text-[13px] font-semibold text-muted">{t.timeline}</h3>
          <ol className="space-y-2" data-testid="timeline">
            {ev.map((e, i) => (
              <li key={i} className="flex items-start gap-3 rounded-xl bg-card px-3 py-2.5 ring-1 ring-line">
                <span className={`mt-1.5 size-2.5 shrink-0 rounded-full ${DOT[e.kind] ?? 'bg-muted'}`} aria-hidden />
                <span className="min-w-0">
                  <span className="block text-[12.5px] leading-tight text-muted">{shortDate(e.date, lang)}</span>
                  <span className={`mt-0.5 block text-[14.5px] leading-snug ${e.kind === 'promise-broken' ? 'font-semibold text-red' : e.kind === 'promise-kept' ? 'font-semibold text-green' : ''}`}>{text(e)}</span>
                </span>
              </li>
            ))}
          </ol>
          <button type="button" onClick={() => { onClose(); s.openBuyer(x.buyer.id); }} className="mt-3 inline-flex min-h-11 items-center px-1 text-[14px] font-semibold text-brand underline underline-offset-2">{t.fullDetails}</button>
        </div>
      </div>
    </div>
  );
}

/* ---------------- settings (sound, import, export, demo panel on phones) ---------------- */

function SettingsSheet({ onClose }: { onClose(): void }) {
  const s = useStore(); const st = useAppState(); const t = useT(); const muted = st.data.settings.muted;
  const openDemo = useContext(DemoDrawerContext);
  const seg = 'min-h-11 flex-1 rounded-xl px-3 text-[14px] font-semibold ring-1';
  return (
    <div className="absolute inset-0 z-40 flex items-end bg-black/40" onClick={onClose} data-testid="settings-sheet">
      <div className="w-full rounded-t-[22px] bg-paper p-4 pb-6 shadow-2xl" onClick={e => e.stopPropagation()} role="dialog" aria-label={t.settings}>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-[18px] font-semibold">{t.settings}</h2>
          <button type="button" onClick={onClose} aria-label={t.close} className="grid size-11 place-items-center rounded-full bg-chip"><X size={18} /></button>
        </div>
        <p className="mb-1.5 text-[13px] font-semibold text-muted">{t.sound}</p>
        <div className="mb-4 flex gap-2">
          <button type="button" aria-pressed={!muted} onClick={() => { if (muted) s.toggleMute(); }} className={`${seg} ${!muted ? 'bg-brand-soft text-brand-dark ring-brand' : 'bg-card ring-line'}`} data-testid="sound-on">{t.soundOn}</button>
          <button type="button" aria-pressed={muted} onClick={() => { if (!muted) s.toggleMute(); }} className={`${seg} ${muted ? 'bg-brand-soft text-brand-dark ring-brand' : 'bg-card ring-line'}`} data-testid="sound-off">{t.soundOff}</button>
        </div>
        <div className="grid gap-2">
          <button type="button" onClick={() => { onClose(); s.openImport(); }} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-card px-4 text-[15px] font-semibold ring-1 ring-line" data-testid="open-import"><Upload size={18} />{t.importTitle}</button>
          <button type="button" onClick={() => { onClose(); void s.exportPayments('tally'); }} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-card px-4 text-[15px] font-semibold ring-1 ring-line"><Download size={18} />{t.exportTally}</button>
          <button type="button" onClick={() => { onClose(); openDemo(); }} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-brand-soft px-4 text-[15px] font-semibold text-brand lg:hidden" data-testid="open-drawer"><PanelRightOpen size={18} />{t.demoPanel}</button>
        </div>
      </div>
    </div>
  );
}

/* ---------------- the screen ---------------- */

/** Does this buyer have an open bill falling due in the next 7 days (and none overdue)? */
const dueThisWeek = (data: AppData, id: string) => openBillsOf(data, id).some(o => o.bill.dueDate >= data.today && o.bill.dueDate <= addDays(data.today, 7));

function matches(f: Filter, x: BuyerSummary, data: AppData): boolean {
  switch (f) {
    case 'late': return x.balance > 0 && x.daysOverdue > 0;
    case 'week': return x.balance > 0 && dueThisWeek(data, x.buyer.id);
    case 'promises': return x.balance > 0 && !!x.openPromise;
    case 'today': return x.balance > 0 && x.openPromise?.promisedDate === data.today;
    case 'paid': return x.balance <= 0;
    default: return true;
  }
}

export function Home() {
  const s = useStore(); const st = useAppState(); const t = useT();
  const { data } = st;
  const all = sortForHome(s.summaries());
  const [filter, setFilter] = useState<Filter>('all');
  const [paidOpen, setPaidOpen] = useState(false); const [settings, setSettings] = useState(false); const [sheetId, setSheetId] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const shown = all.filter(x => matches(filter, x, data));
  const owing = shown.filter(x => x.balance > 0), paid = shown.filter(x => x.balance <= 0);

  // bring highlighted buyers into view (open the paid group / reset the filter if they are hidden)
  useEffect(() => {
    if (!st.highlight.length) return;
    const id = st.highlight[0]; const x = all.find(a => a.buyer.id === id);
    if (x && !matches(filter, x, data)) setFilter('all');
    if (x && x.balance <= 0) setPaidOpen(true);
    const go = () => listRef.current?.querySelector(`[data-buyer="${id}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    go(); setTimeout(go, 80);
  }, [st.highlight]); // eslint-disable-line react-hooks/exhaustive-deps

  const chips: [Filter, string][] = [['all', t.fAll], ['late', t.fLate], ['promises', t.fPromises], ['paid', t.fPaid]];
  const extra: [Filter, string] | null = filter === 'week' ? ['week', t.statWeek] : filter === 'today' ? ['today', t.statPromises] : null;
  const chip = (active: boolean) => `inline-flex h-9 items-center gap-1 rounded-full px-3.5 text-[13.5px] font-semibold ${active ? 'bg-brand text-white' : 'bg-chip text-ink ring-1 ring-line'}`;
  const sheetBuyer = sheetId ? all.find(a => a.buyer.id === sheetId) : undefined;

  return (
    <div className="flex flex-col gap-4 pb-4">
      <Header onSettings={() => setSettings(true)} />
      <Hero filter={filter} setFilter={setFilter} />
      <QuickActions />
      <section ref={listRef} aria-label={t.accountsTitle}>
        <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-2" data-testid="filters">
          <h2 className="text-[18px] font-semibold">{t.accountsTitle}</h2>
          <div className="flex flex-wrap items-center gap-2">
            {chips.map(([f, label]) => <button key={f} type="button" aria-pressed={filter === f} onClick={() => setFilter(f)} className={chip(filter === f)} data-testid={`filter-${f}`}>{label}</button>)}
            {extra && <button type="button" aria-pressed onClick={() => setFilter('all')} aria-label={t.clearFilter} className={chip(true)} data-testid={`filter-${extra[0]}`}>{extra[1]}<X size={14} /></button>}
          </div>
        </div>
        <div className="flex flex-col gap-3" data-testid="buyer-list">
          {owing.map(x => { const hl = st.highlight.includes(x.buyer.id); return <BuyerCard key={x.buyer.id + (hl ? '-hl' : '')} x={x} hl={hl} onOpen={setSheetId} />; })}
          {filter === 'paid' && paid.map(x => <PaidRow key={x.buyer.id} x={x} hl={st.highlight.includes(x.buyer.id)} onOpen={setSheetId} />)}
          {filter === 'all' && paid.length > 0 && (
            <div>
              <button type="button" onClick={() => setPaidOpen(o => !o)} aria-expanded={paidOpen} data-testid="paid-group"
                className="flex min-h-12 w-full items-center justify-between rounded-[14px] bg-green-soft px-4 text-left text-[14.5px] font-semibold text-green">
                <span className="min-w-0 truncate">{t.paidGroup(paid.length)}</span>
                <ChevronDown size={18} className={`shrink-0 transition-transform ${paidOpen ? 'rotate-180' : ''}`} />
              </button>
              {paidOpen && <div className="mt-2 flex flex-col gap-2">{paid.map(x => <PaidRow key={x.buyer.id + (st.highlight.includes(x.buyer.id) ? '-hl' : '')} x={x} hl={st.highlight.includes(x.buyer.id)} onOpen={setSheetId} />)}</div>}
            </div>
          )}
          {shown.length === 0 && <p className="rounded-[14px] bg-card p-4 text-center text-muted ring-1 ring-line" data-testid="no-accounts">{t.noAccounts}</p>}
        </div>
      </section>
      {settings && <SettingsSheet onClose={() => setSettings(false)} />}
      {sheetBuyer && <BuyerSheet x={sheetBuyer} onClose={() => setSheetId(null)} />}
    </div>
  );
}
