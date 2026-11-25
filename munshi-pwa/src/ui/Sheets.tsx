import { useState } from 'react';
import { ChevronDown, Download, FileUp, RotateCcw } from 'lucide-react';
import { store, useStore } from '../store';
import { balanceOf, owingViews, paidViews } from '../domain/rules';
import { inr } from '../lib/money';
import { LANGS, t } from '../i18n';
import { install, useCanInstall } from './install';
import { BuyerCard } from './BuyerCard';
import { Field, Sheet, btn, cx, inputCls } from './common';

const NEW = '__new';

/* ---------- tap-only forms: they feed the same confirmation flow as voice ---------- */
export function SaleForm() {
  const st = useStore(), lang = st.data.settings.lang;
  const [buyerId, setBuyerId] = useState(''), [name, setName] = useState(''), [phone, setPhone] = useState(''), [amount, setAmount] = useState(''), [days, setDays] = useState(30), [err, setErr] = useState('');
  const submit = () => {
    const amt = Number(amount.replace(/[^\d.]/g, ''));
    if (!buyerId || (buyerId === NEW && !name.trim())) return setErr(t(lang, 'needBuyer'));
    if (!(amt > 0)) return setErr(t(lang, 'needAmount'));
    const id = buyerId === NEW ? store.createBuyer(name, phone) : buyerId; if (!id) return;
    store.startFlow('sale', null, { buyerId: id, amount: amt, days });
  };
  return (
    <Sheet title={t(lang, 'formSale')} lang={lang} onClose={() => store.closeSheet()}>
      <form className="space-y-3" onSubmit={e => { e.preventDefault(); submit(); }} data-testid="sale-form">
        <Field label={t(lang, 'pickBuyer')}>
          <select value={buyerId} onChange={e => { setBuyerId(e.target.value); setErr(''); }} className={inputCls} data-testid="buyer-select">
            <option value="">{t(lang, 'pickBuyer')}</option>
            {st.data.buyers.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
            <option value={NEW}>{t(lang, 'newBuyer')}</option>
          </select>
        </Field>
        {buyerId === NEW && (
          <div className="grid gap-2">
            <input value={name} onChange={e => setName(e.target.value)} placeholder={t(lang, 'newBuyerName')} aria-label={t(lang, 'newBuyerName')} className={inputCls} data-testid="nb-name" />
            <input value={phone} onChange={e => setPhone(e.target.value)} inputMode="tel" placeholder={t(lang, 'newBuyerPhone')} aria-label={t(lang, 'newBuyerPhone')} className={inputCls} />
          </div>
        )}
        <Field label={t(lang, 'amountLbl')}><input value={amount} onChange={e => { setAmount(e.target.value); setErr(''); }} inputMode="numeric" className={inputCls} data-testid="form-amount" /></Field>
        <Field label={t(lang, 'daysLbl')}>
          <div className="flex flex-wrap gap-2">{[15, 30, 45, 60].map(n => <button key={n} type="button" onClick={() => setDays(n)} aria-pressed={days === n} className={cx(btn.soft, days === n && 'ring-2 ring-brand')}>{t(lang, 'daysU', { n })}</button>)}</div>
        </Field>
        {err && <p className="text-[13.5px] font-semibold text-red" role="alert">{err}</p>}
        <button type="submit" className={btn.primary + ' w-full'} data-testid="form-next">{t(lang, 'next')}</button>
      </form>
    </Sheet>
  );
}

export function PayForm() {
  const st = useStore(), lang = st.data.settings.lang, list = owingViews(st.data, st.today);
  const [buyerId, setBuyerId] = useState(''), [amount, setAmount] = useState(''), [err, setErr] = useState('');
  const bal = buyerId ? balanceOf(st.data, buyerId) : 0;
  const submit = (override?: number) => {
    const amt = override ?? Number(amount.replace(/[^\d.]/g, ''));
    if (!buyerId) return setErr(t(lang, 'needBuyer'));
    if (!(amt > 0)) return setErr(t(lang, 'needAmount'));
    store.startFlow('payment', null, { buyerId, amount: amt });
  };
  return (
    <Sheet title={t(lang, 'formPay')} lang={lang} onClose={() => store.closeSheet()}>
      <form className="space-y-3" onSubmit={e => { e.preventDefault(); submit(); }} data-testid="pay-form">
        <Field label={t(lang, 'pickBuyer')}>
          <select value={buyerId} onChange={e => { setBuyerId(e.target.value); setErr(''); }} className={inputCls} data-testid="buyer-select">
            <option value="">{t(lang, 'pickBuyer')}</option>
            {list.map(v => <option key={v.buyer.id} value={v.buyer.id}>{v.buyer.name} · {inr(v.balance)}</option>)}
          </select>
        </Field>
        <Field label={t(lang, 'amountLbl')}><input value={amount} onChange={e => { setAmount(e.target.value); setErr(''); }} inputMode="numeric" className={inputCls} data-testid="form-amount" /></Field>
        {bal > 0 && <button type="button" className={btn.soft} onClick={() => submit(bal)}>{t(lang, 'fullBal', { amt: inr(bal) })}</button>}
        {err && <p className="text-[13.5px] font-semibold text-red" role="alert">{err}</p>}
        <button type="submit" className={btn.primary + ' w-full'} data-testid="form-next">{t(lang, 'next')}</button>
      </form>
    </Sheet>
  );
}

export function RemindPicker() {
  const st = useStore(), lang = st.data.settings.lang, list = owingViews(st.data, st.today);
  return (
    <Sheet title={t(lang, 'formRemind')} lang={lang} onClose={() => store.closeSheet()}>
      <div className="space-y-2" data-testid="remind-list">
        {list.length === 0 && <p className="text-muted">{t(lang, 'sayPendNone')}</p>}
        {list.map(v => <BuyerCard key={v.buyer.id} id={v.buyer.id} />)}
      </div>
    </Sheet>
  );
}

/* ---------- all buyers ---------- */
export function AllBuyers() {
  const st = useStore(), lang = st.data.settings.lang, owing = owingViews(st.data, st.today), paid = paidViews(st.data, st.today); const [open, setOpen] = useState(false);
  return (
    <Sheet title={t(lang, 'allTitle')} lang={lang} onClose={() => store.closeSheet()} tall>
      <div className="space-y-2.5" data-testid="all-buyers">
        {owing.length === 0 && paid.length === 0 && <p className="text-muted">{t(lang, 'noBuyers')}</p>}
        {owing.map(v => <BuyerCard key={v.buyer.id} id={v.buyer.id} onAfter={() => store.closeSheet()} />)}
        {paid.length > 0 && (
          <>
            <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} data-testid="paid-row" className="flex min-h-12 w-full items-center justify-between rounded-[14px] bg-green-soft px-4 text-left text-[14.5px] font-semibold text-green">
              <span>{t(lang, 'clearRow', { n: paid.length })}</span><ChevronDown size={18} className={cx('transition-transform', open && 'rotate-180')} />
            </button>
            {open && paid.map(v => <BuyerCard key={v.buyer.id} id={v.buyer.id} compact />)}
          </>
        )}
      </div>
    </Sheet>
  );
}

/* ---------- settings ---------- */
export function SettingsSheet() {
  const st = useStore(), s = st.data.settings, lang = s.lang, canInstall = useCanInstall();
  const [biz, setBiz] = useState(s.businessName), [owner, setOwner] = useState(s.ownerName), [upi, setUpi] = useState(s.upi);
  const commit = () => store.updateSettings({ businessName: biz.trim(), ownerName: owner.trim(), upi: upi.trim() });
  return (
    <Sheet title={t(lang, 'settings')} lang={lang} onClose={() => { commit(); store.closeSheet(); }} tall>
      <div className="space-y-3" data-testid="settings">
        <Field label={t(lang, 'setBusiness')}><input value={biz} onChange={e => setBiz(e.target.value)} onBlur={commit} className={inputCls} data-testid="set-business" /></Field>
        <Field label={t(lang, 'setOwner')}><input value={owner} onChange={e => setOwner(e.target.value)} onBlur={commit} className={inputCls} data-testid="set-owner" /></Field>
        <Field label={`${t(lang, 'setUpi')} · ${t(lang, 'setUpiHint')}`}><input value={upi} onChange={e => setUpi(e.target.value)} onBlur={commit} placeholder="name@bank" autoCapitalize="none" className={inputCls} data-testid="set-upi" /></Field>
        <Field label={t(lang, 'setLang')}>
          <div className="flex gap-2">{LANGS.map(l => <button key={l.id} type="button" aria-pressed={lang === l.id} onClick={() => store.updateSettings({ lang: l.id })} className={cx(btn.secondary, 'flex-1', lang === l.id && '!border-brand !bg-brand-soft !text-brand-text')}>{l.label}</button>)}</div>
        </Field>
        <Field label={t(lang, 'setVoice')}>
          <div className="flex gap-2">{([true, false] as const).map(on => <button key={String(on)} type="button" aria-pressed={s.voiceOn === on} onClick={() => store.updateSettings({ voiceOn: on })} className={cx(btn.secondary, 'flex-1', s.voiceOn === on && '!border-brand !bg-brand-soft !text-brand-text')}>{t(lang, on ? 'setOn' : 'setOff')}</button>)}</div>
        </Field>
        <button type="button" className={btn.secondary + ' w-full'} onClick={() => { commit(); store.startReimport(); }} data-testid="set-reimport"><FileUp size={17} />{t(lang, 'setReimport')}</button>
        {canInstall && <button type="button" className={btn.soft + ' w-full'} onClick={() => void install()} data-testid="set-install"><Download size={17} />{t(lang, 'setInstall')}</button>}
        <button type="button" className={btn.secondary + ' w-full !text-red'} onClick={() => { if (window.confirm(t(lang, 'setResetAsk'))) { store.resetSample(); } }} data-testid="set-reset"><RotateCcw size={17} />{t(lang, 'setReset')}</button>
      </div>
    </Sheet>
  );
}
