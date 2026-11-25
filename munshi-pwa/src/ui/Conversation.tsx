import { useEffect, useRef, useState } from 'react';
import { Check, Headphones, MessageCircle, Plus, Square } from 'lucide-react';
import { store, useStore, nextFriday, type Flow, type Msg } from '../store';
import { balanceOf, buyerById, lateDaysOf, LANG_NAME, owingViews, urgentItem } from '../domain/rules';
import { addDays, fmtDate } from '../lib/dates';
import { inr } from '../lib/money';
import { EXAMPLES, t } from '../i18n';
import type { Lang } from '../domain/types';
import { BuyerCard } from './BuyerCard';
import { Field, TAG_STYLE, btn, cx, inputCls } from './common';

/* ---------- Munshi's first message: greeting, the single most urgent item, tappable examples ---------- */
function Greeting() {
  const st = useStore(), lang = st.data.settings.lang, owner = st.data.settings.ownerName;
  const u = urgentItem(st.data, st.today);
  const name = (id: string) => buyerById(st.data, id)!.name;
  const amt = (id: string) => inr(balanceOf(st.data, id));
  let text: string;
  if (u.kind === 'dispute') text = t(lang, 'urgentDispute', { name: name(u.id), n: u.n, amt: amt(u.id) });
  else if (u.kind === 'broken1') text = t(lang, 'urgentBroken1', { name: name(u.id), amt: amt(u.id), days: lateDaysOf(st.data, u.id, st.today) });
  else if (u.kind === 'late') text = t(lang, 'urgentLate', { name: name(u.id), amt: amt(u.id), days: lateDaysOf(st.data, u.id, st.today) });
  else if (u.kind === 'today') text = t(lang, 'urgentToday', { name: name(u.id), amt: amt(u.id) });
  else text = t(lang, 'urgentClear');
  const hello = t(lang, 'hello', { owner }).replace(/\s+!/, '!').replace('  ', ' ');
  return (
    <div className="flex gap-2" data-testid="greeting">
      <Avatar />
      <div className="min-w-0 flex-1 space-y-2">
        <div className="rounded-[14px] rounded-tl-sm border border-line bg-card p-3">
          <p className="text-[15px] font-semibold">{hello}</p>
          <p className="mt-1 text-[15px]" data-testid="urgent-text">{text}</p>
          {u.kind !== 'clear' && (
            <div className="mt-2.5 flex flex-wrap gap-2">
              {u.kind === 'dispute' && <button type="button" className={btn.primary + ' !h-11'} onClick={() => store.openEvidence(u.id)} data-testid="urgent-evidence">{t(lang, 'bEvidence')}</button>}
              {u.kind !== 'today' && <button type="button" className={u.kind === 'dispute' ? btn.secondary : btn.primary + ' !h-11'} onClick={() => store.startFlow('remind', null, { buyerId: u.id })} data-testid="urgent-remind">{t(lang, 'bRemind')}</button>}
              {u.kind === 'today' && <button type="button" className={btn.primary + ' !h-11'} onClick={() => store.startFlow('payment', null, { buyerId: u.id })}>{t(lang, 'bPaidBtn')}</button>}
            </div>
          )}
        </div>
        <Examples />
      </div>
    </div>
  );
}

export function Examples() {
  const lang = useStore().data.settings.lang;
  return (
    <div data-testid="examples">
      <p className="mb-1.5 text-[13px] font-semibold text-muted">{t(lang, 'tryHeader')}</p>
      <div className="flex flex-wrap gap-2">
        {EXAMPLES[lang].map(ex => (
          <button key={ex} type="button" onClick={() => void store.send(ex, { via: 'example' })} className="rounded-full border border-line bg-chip px-3 py-1.5 text-left text-[13.5px] leading-snug text-ink">{ex}</button>
        ))}
      </div>
    </div>
  );
}

const Avatar = () => <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-full bg-brand text-[15px] font-bold text-on-brand" aria-hidden>મ</span>;

/* ---------- message bubbles ---------- */
function UserBubble({ m }: { m: Msg }) {
  return (
    <div className="flex flex-col items-end gap-1 rise" data-testid="user-msg">
      <div className={cx('max-w-[88%] rounded-[14px] rounded-tr-sm bg-brand px-3 py-2 text-[15px] text-on-brand', m.noisy && 'opacity-80')}>{m.text}</div>
      {m.tags && m.tags.length > 0 && (
        <div className="flex max-w-[88%] flex-wrap justify-end gap-1" data-testid="tags">
          {m.tags.map((tg, i) => <span key={i} className={cx('rounded-full px-2 py-0.5 text-[12px] font-semibold', TAG_STYLE[tg.role])} data-role={tg.role}>{tg.text}</span>)}
        </div>
      )}
    </div>
  );
}

function MunshiBubble({ m }: { m: Msg }) {
  const st = useStore(), lang = st.data.settings.lang;
  return (
    <div className="flex gap-2 rise" data-testid="munshi-msg">
      <Avatar />
      <div className="min-w-0 flex-1 space-y-2">
        {m.text && !m.card?.t.startsWith('top3') && <div className="rounded-[14px] rounded-tl-sm border border-line bg-card px-3 py-2 text-[15px]">{m.text}</div>}
        {m.card?.t === 'top3' && (
          <div className="space-y-2" data-testid="top3">
            <div className="rounded-[14px] rounded-tl-sm border border-line bg-card px-3 py-2 text-[15px]">{t(lang, 'sayPendHead')}</div>
            {m.card.ids.map(id => <BuyerCard key={id} id={id} />)}
          </div>
        )}
        {m.card?.t === 'buyer' && <BuyerCard id={m.card.id} actions={false} />}
        {m.card?.t === 'reminder' && <ReminderCard m={m} />}
      </div>
    </div>
  );
}

/* ---------- reminder: WhatsApp-style bubble ---------- */
function ReminderCard({ m }: { m: Msg }) {
  const st = useStore(), lang = st.data.settings.lang, c = m.card as Extract<NonNullable<Msg['card']>, { t: 'reminder' }>;
  const b = buyerById(st.data, c.buyerId)!;
  const [playing, setPlaying] = useState(false);
  const hasUpi = !!st.data.settings.upi.trim();
  return (
    <div className="rounded-[14px] border border-line bg-card p-3" data-testid="reminder-card">
      <p className="text-[13px] font-semibold text-muted">{t(lang, 'remTitle')} · {t(lang, 'remTo', { name: b.name, lang: LANG_NAME[c.lang] })}</p>
      <div className="mt-2 rounded-xl rounded-tr-sm bg-green-soft p-3">
        <p className="whitespace-pre-line text-[15px] text-ink" data-testid="reminder-text">{c.text}</p>
      </div>
      {!hasUpi && <button type="button" className="mt-2 text-[13.5px] font-semibold text-brand-text underline underline-offset-2" onClick={() => store.openSheet('settings')} data-testid="add-upi">{t(lang, 'remAddUpi')}</button>}
      {!b.phone && <p className="mt-2 text-[13px] text-muted">{t(lang, 'remNoPhone')}</p>}
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" className={btn.wa + ' flex-1'} onClick={() => store.sendReminder(m.id)} data-testid="wa-send"><MessageCircle size={18} />{t(lang, 'remSend')}</button>
        <button type="button" className={btn.secondary + ' !min-h-12'} onClick={() => { if (playing) { store.stopListenReminder(); setPlaying(false); } else { store.listenReminder(m.id); setPlaying(true); setTimeout(() => setPlaying(false), 15000); } }} data-testid="wa-listen">
          {playing ? <Square size={16} /> : <Headphones size={16} />}{t(lang, playing ? 'remStop' : 'remListen')}
        </button>
      </div>
      <p className="mt-2 text-[12.5px] text-muted">{c.sent ? '✓ ' : ''}{t(lang, 'remNote')}</p>
    </div>
  );
}

/* ---------- confirmation card ---------- */
function Row({ k, children, mark }: { k: string; children: React.ReactNode; mark?: 'amount' | 'date' | 'buyer' }) {
  const cls = mark === 'amount' ? 'rounded-md bg-gold-soft px-1.5 text-gold-ink' : mark === 'date' ? 'rounded-md bg-blue-soft px-1.5 text-blue' : mark === 'buyer' ? 'rounded-md bg-brand-soft px-1.5 text-brand-text' : '';
  return <div className="flex items-center justify-between gap-3 border-b border-line py-2 last:border-0"><span className="text-[13px] text-muted">{k}</span><b className={cx('min-w-0 text-right text-[15px] font-semibold', cls)}>{children}</b></div>;
}
function ConfirmCard({ f }: { f: Flow }) {
  const st = useStore(), lang = st.data.settings.lang, b = buyerById(st.data, f.buyerId!)!;
  const extra = store.needsExtra(f);
  const bal = balanceOf(st.data, b.id);
  return (
    <div className="rounded-[14px] border border-line bg-card p-3 rise" data-testid="confirm-card">
      <p className="text-[13px] font-semibold text-muted">{t(lang, f.kind === 'sale' ? 'cSale' : f.kind === 'payment' ? 'cPay' : 'cPromise')}</p>
      <div className="mt-1">
        <Row k={t(lang, 'rBuyer')} mark="buyer">{b.name}</Row>
        {f.kind !== 'promise' && <Row k={t(lang, 'rAmount')} mark="amount"><span className="tabular text-[17px]" data-testid="confirm-amount">{inr(f.amount!)}</span></Row>}
        {f.kind === 'sale' && <><Row k={t(lang, 'rDays')} mark="date">{t(lang, 'daysU', { n: f.days! })}</Row><Row k={t(lang, 'rDue')} mark="date">{fmtDate(addDays(st.today, f.days!), lang)}</Row></>}
        {f.kind === 'payment' && <Row k={t(lang, 'rBal')}><span className="tabular">{inr(bal)} → {inr(Math.max(0, bal - f.amount!))}</span></Row>}
        {f.kind === 'promise' && <><Row k={t(lang, 'rDate')} mark="date">{fmtDate(f.date!, lang)}</Row>{f.quote && <Row k={t(lang, 'rSaid')}><span className="font-normal italic">“{f.quote}”</span></Row>}</>}
      </div>
      {extra && <p className="mt-2 rounded-lg bg-gold-soft px-3 py-2 text-[13.5px] font-semibold text-gold-ink" data-testid="extra-warn">{extra === 'big' ? t(lang, 'warnBig', { x: store.bigFactor(f) }) : t(lang, 'warnOver', { bal: inr(bal) })}</p>}
      <div className="mt-3 grid grid-cols-[1.4fr_1fr] gap-2">
        <button type="button" className={btn.primary} onClick={() => void store.tapYes()} data-testid="yes"><Check size={18} />{t(lang, 'yes')}</button>
        <button type="button" className={btn.secondary + ' !h-12'} onClick={() => void store.tapNo()} data-testid="no">{t(lang, 'no')}</button>
      </div>
    </div>
  );
}

/* ---------- small inputs used by prompts ---------- */
export function AmountInput({ onSubmit, autoFocus, chips, label, initial }: { onSubmit(n: number): void; autoFocus?: boolean; chips?: { label: string; value: number }[]; label?: string; initial?: number }) {
  const lang = useStore().data.settings.lang; const [v, setV] = useState(initial ? String(initial) : ''); const ref = useRef<HTMLInputElement>(null);
  useEffect(() => { if (autoFocus) ref.current?.focus(); }, [autoFocus]);
  const go = () => { const n = Number(v.replace(/[^\d.]/g, '')); if (n > 0) onSubmit(n); };
  return (
    <div className="space-y-2">
      {chips && chips.length > 0 && <div className="flex flex-wrap gap-2">{chips.map(c => <button key={c.label} type="button" className={btn.soft} onClick={() => onSubmit(c.value)}>{c.label}</button>)}</div>}
      <form className="flex gap-2" onSubmit={e => { e.preventDefault(); go(); }}>
        <input ref={ref} inputMode="numeric" value={v} onChange={e => setV(e.target.value)} placeholder={label || t(lang, 'amountLbl')} aria-label={label || t(lang, 'amountLbl')} className={inputCls} data-testid="amount-input" />
        <button type="submit" className={btn.primary + ' shrink-0'} data-testid="amount-ok">{t(lang, 'ok')}</button>
      </form>
    </div>
  );
}
export function DaysPicker({ value, onPick }: { value?: number; onPick(n: number): void }) {
  const lang = useStore().data.settings.lang; const [v, setV] = useState('');
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">{[15, 30, 45, 60].map(n => <button key={n} type="button" onClick={() => onPick(n)} className={cx(btn.soft, value === n && 'ring-2 ring-brand')}>{t(lang, 'daysU', { n })}</button>)}</div>
      <form className="flex gap-2" onSubmit={e => { e.preventDefault(); const n = Number(v); if (n > 0) onPick(n); }}>
        <input inputMode="numeric" value={v} onChange={e => setV(e.target.value)} placeholder={t(lang, 'daysLbl')} aria-label={t(lang, 'daysLbl')} className={inputCls} />
        <button type="submit" className={btn.secondary + ' shrink-0'}>{t(lang, 'ok')}</button>
      </form>
    </div>
  );
}
export function DatePicker({ onPick }: { onPick(d: string): void }) {
  const st = useStore(), lang = st.data.settings.lang; const [v, setV] = useState('');
  const opts: [string, string][] = [[t(lang, 'pTomorrow'), addDays(st.today, 1)], [t(lang, 'pFriday'), nextFriday(st.today)], [t(lang, 'pNextWeek'), addDays(st.today, 7)]];
  return (
    <div className="space-y-2">
      <div className="grid grid-cols-3 gap-2">{opts.map(([l, d]) => <button key={l} type="button" className={btn.soft + ' flex-col !gap-0 py-1'} onClick={() => onPick(d)} data-testid="date-chip"><span>{l}</span><small className="text-[12px] font-medium">{fmtDate(d, lang)}</small></button>)}</div>
      <form className="flex gap-2" onSubmit={e => { e.preventDefault(); if (v) onPick(v); }}>
        <input type="date" min={addDays(st.today, 0)} value={v} onChange={e => setV(e.target.value)} aria-label={t(lang, 'dateLbl')} className={inputCls} />
        <button type="submit" className={btn.secondary + ' shrink-0'}>{t(lang, 'ok')}</button>
      </form>
    </div>
  );
}

function NewBuyerForm({ onSave }: { onSave(name: string, phone: string): void }) {
  const lang = useStore().data.settings.lang; const [n, setN] = useState(''), [p, setP] = useState('');
  return (
    <form className="space-y-2 rounded-xl border border-line bg-card p-3" onSubmit={e => { e.preventDefault(); if (n.trim()) onSave(n, p); }}>
      <input value={n} onChange={e => setN(e.target.value)} placeholder={t(lang, 'newBuyerName')} aria-label={t(lang, 'newBuyerName')} className={inputCls} data-testid="nb-name" />
      <input value={p} onChange={e => setP(e.target.value)} inputMode="tel" placeholder={t(lang, 'newBuyerPhone')} aria-label={t(lang, 'newBuyerPhone')} className={inputCls} />
      <button type="submit" className={btn.primary + ' w-full'} data-testid="nb-save">{t(lang, 'save')}</button>
    </form>
  );
}

/* ---------- the question Munshi is waiting on ---------- */
function Prompt({ f }: { f: Flow }) {
  const st = useStore(), lang = st.data.settings.lang; const [adding, setAdding] = useState(false);
  const focus = f.fails >= 2;
  if (f.awaiting === 'ambig' && f.cands) return <div className="grid grid-cols-2 gap-2" data-testid="ambig">{f.cands.map(id => <button key={id} type="button" className={btn.soft + ' !min-h-12'} onClick={() => void store.answer('buyer', id)}>{buyerById(st.data, id)!.name}</button>)}</div>;
  if (f.awaiting === 'buyer') {
    const list = f.kind === 'payment' || f.kind === 'remind' ? owingViews(st.data, st.today).map(v => v.buyer) : st.data.buyers;
    return (
      <div className="space-y-2" data-testid="buyer-prompt">
        <div className="grid grid-cols-2 gap-2">{list.map(b => <button key={b.id} type="button" className={btn.soft + ' !min-h-12 truncate'} onClick={() => void store.answer('buyer', b.id)}>{b.name}</button>)}</div>
        {f.kind === 'sale' && (adding ? <NewBuyerForm onSave={(n, p) => void store.answerNewBuyer(n, p)} /> : <button type="button" className={btn.ghost} onClick={() => setAdding(true)} data-testid="nb-open"><Plus size={16} />{t(lang, 'newBuyer')}</button>)}
      </div>
    );
  }
  if (f.awaiting === 'amount') {
    const bal = f.buyerId ? balanceOf(st.data, f.buyerId) : 0;
    return <AmountInput key={f.fails} autoFocus={focus || f.kind === 'payment'} onSubmit={n => void store.answer('amount', n)} chips={f.kind === 'payment' && bal > 0 ? [{ label: t(lang, 'fullBal', { amt: inr(bal) }), value: bal }] : []} />;
  }
  if (f.awaiting === 'date') return <DatePicker onPick={d => void store.answer('date', d)} />;
  if (f.awaiting === 'confirm') return <ConfirmCard f={f} />;
  if (f.awaiting === 'edit') return <EditPanel f={f} />;
  return null;
}

function EditPanel({ f }: { f: Flow }) {
  const lang = useStore().data.settings.lang;
  return (
    <div className="space-y-3 rounded-[14px] border border-line bg-card p-3" data-testid="edit-panel">
      <p className="text-[14px] font-semibold">{t(lang, 'editTitle')}</p>
      {f.kind !== 'promise' && <Field label={t(lang, 'fieldAmount')}><AmountInput initial={f.amount ?? undefined} onSubmit={n => store.applyEdit({ amount: n })} /></Field>}
      {f.kind === 'sale' && <Field label={t(lang, 'daysLbl')}><DaysPicker value={f.days ?? undefined} onPick={n => store.applyEdit({ days: n })} /></Field>}
      {f.kind === 'promise' && <Field label={t(lang, 'dateLbl')}><DatePicker onPick={d => store.applyEdit({ date: d })} /></Field>}
      <button type="button" className={btn.ghost} onClick={() => store.cancelFlow()}>{t(lang, 'cancel')}</button>
    </div>
  );
}

/* ---------- the whole conversation area ---------- */
export function Conversation() {
  const st = useStore(); const end = useRef<HTMLDivElement>(null);
  useEffect(() => { end.current?.scrollIntoView({ block: 'end', behavior: 'smooth' }); }, [st.messages.length, st.flow?.awaiting, st.flow?.fails]);
  return (
    <section className="space-y-3 px-4 pb-4" aria-live="polite" data-testid="conversation">
      <Greeting />
      {st.messages.map(m => (m.who === 'u' ? <UserBubble key={m.id} m={m} /> : <MunshiBubble key={m.id} m={m} />))}
      {st.flow?.awaiting && <div className="pl-10"><Prompt f={st.flow} /></div>}
      <div ref={end} />
    </section>
  );
}
export const LangLabel = (l: Lang) => LANG_NAME[l];
