import { useState } from 'react';
import { Check, Keyboard, Mic, Send, Square, Undo2, X } from 'lucide-react';
import { formatINR } from '../domain/money';
import { shortDate, fullDate } from '../app/i18n';
import { promptFor, type Prompt } from '../app/prompt';
import { useAppState, useStore, useT } from './useStore';
import { Btn, Keypad, TranscriptView, Wave } from './components';

/** Bottom dock: Munshi's reply, the transcript, tap/keypad alternatives for every voice step, mic and typing. */
export function Assistant() {
  const s = useStore(); const st = useAppState(); const t = useT();
  const [text, setText] = useState('');
  const prompt = promptFor(st.dialog, st.data);
  const expanded = !!prompt || st.listening || !!st.interim;

  return (
    <div className="absolute inset-x-0 bottom-0 z-20 flex flex-col" data-testid="assistant">
      {st.undo && (
        <div className="mx-3 mb-2 flex items-center justify-between gap-2 rounded-xl bg-ink px-3 py-2 text-white shadow-lg" role="status">
          <span className="min-w-0 truncate text-[14px]"><Check size={16} className="mr-1 inline" />{t.savedToast} · {st.undo.label}</span>
          <button type="button" onClick={() => void s.undo()} className="inline-flex min-h-10 shrink-0 items-center gap-1 rounded-lg px-3 font-bold text-amber-300" data-testid="undo"><Undo2 size={16} />{t.undo}</button>
        </div>
      )}
      {st.toast && <div className="mx-3 mb-2 rounded-xl bg-amber-100 px-3 py-2 text-[14px] text-amber-900 ring-1 ring-amber-300">{st.toast}</div>}

      <div className={`rounded-t-3xl bg-white shadow-[0_-8px_24px_rgba(0,0,0,.12)] ring-1 ring-line ${expanded ? 'max-h-[62vh]' : ''} flex flex-col`}>
        <div className="scroll-thin space-y-2 overflow-y-auto px-4 pt-3">
          {st.reply && (
            <div className="flex items-start gap-2" data-testid="reply">
              <span className="grid size-8 shrink-0 place-items-center rounded-full bg-brand text-sm font-bold text-white">{t.munshi[0]}</span>
              <p className={`min-w-0 flex-1 whitespace-pre-line pt-1 text-[16px] font-semibold leading-6 ${expanded ? '' : 'line-clamp-2'}`} aria-live="polite">{st.reply.display}</p>
              {prompt && <button type="button" onClick={() => void s.cancel()} aria-label={t.cancel} className="grid size-9 shrink-0 place-items-center rounded-lg text-muted"><X size={20} /></button>}
            </div>
          )}
          {st.interim !== null && st.interim !== undefined && (
            <div className="flex items-center gap-2 rounded-xl bg-paper px-3 py-2 text-[17px] text-muted">{st.listening && <Wave />}<span className="min-w-0 flex-1">{st.interim || t.listening}</span></div>
          )}
          {st.transcript && st.interim === null && expanded && <TranscriptView tr={st.transcript} />}
          {prompt && <PromptView prompt={prompt} />}
        </div>

        {st.typing && (
          <form className="flex gap-2 px-4 pt-3" onSubmit={e => { e.preventDefault(); s.submitText(text); setText(''); }}>
            <input value={text} onChange={e => setText(e.target.value)} placeholder={t.typeHere} aria-label={t.typeInstead} autoFocus
              className="min-h-12 min-w-0 flex-1 rounded-xl bg-paper px-3 text-[16px] ring-1 ring-line" data-testid="type-input" />
            <Btn tone="primary" type="submit" aria-label={t.send}><Send size={18} /></Btn>
          </form>
        )}

        <div className="grid grid-cols-[1fr_auto_1fr] items-center px-5 pb-4 pt-3">
          <button type="button" onClick={() => s.setTyping(!st.typing)} aria-label={t.typeInstead} title={t.typeInstead}
            className={`grid size-12 place-items-center justify-self-start rounded-full ring-1 ${st.typing ? 'bg-brand-soft ring-brand' : 'ring-line'}`} data-testid="kb"><Keyboard size={22} /></button>
          <div className="flex flex-col items-center gap-1">
            <button type="button" onClick={() => s.micTap()} aria-label={st.listening ? t.stop : t.tapToSpeak}
              className={`relative grid size-[76px] place-items-center rounded-full text-white shadow-lg ${st.listening ? 'mic-ring bg-brand-dark' : 'bg-brand'}`} data-testid="mic">
              {st.listening ? <Square size={28} fill="currentColor" /> : <Mic size={36} />}
            </button>
            <span className="text-[12px] font-semibold text-brand-dark">{st.listening ? t.listening : t.tapToSpeak}</span>
          </div>
          <span />
        </div>
      </div>
    </div>
  );
}

function PromptView({ prompt }: { prompt: NonNullable<Prompt> }) {
  const s = useStore(); const { data } = useAppState(); const t = useT();
  const lang = data.settings.uiLang;
  const name = (id: string) => data.buyers.find(b => b.id === id)?.name ?? id;
  const yesNo = (
    <div className="grid grid-cols-2 gap-2 pb-1">
      <Btn tone="primary" size="lg" onClick={() => void s.confirm()} data-testid="confirm"><Check size={22} />{t.confirm}</Btn>
      <Btn size="lg" onClick={() => void s.cancel()} data-testid="cancel"><X size={22} />{t.cancel}</Btn>
    </div>
  );
  switch (prompt.kind) {
    case 'confirm': {
      const c = prompt.card;
      const row = (k: string, v: string, cls = '') => <div className="flex items-center justify-between gap-3"><span className="text-[14px] text-muted">{k}</span><span className={`text-right font-semibold ${cls}`}>{v}</span></div>;
      return (
        <div className="space-y-2 pb-1">
          <div className={`space-y-1.5 rounded-2xl p-3 ring-1 ${c.big ? 'bg-amber-50 ring-amber-400' : 'bg-paper ring-line'}`} data-testid="confirm-card">
            {row(t.field.buyerName, c.buyer + (c.newBuyer ? ` (${t.rowNewBuyer})` : ''), 'text-brand-dark')}
            {c.amount !== undefined && row(t.amount, formatINR(c.amount), 'text-2xl tabular-nums')}
            {c.creditDays !== undefined && row(t.creditDays, String(c.creditDays))}
            {c.dueDate && row(t.dueDate, fullDate(c.dueDate, lang))}
            {c.promiseDate && row(t.promise, shortDate(c.promiseDate, lang), 'text-blue-800')}
            {c.followUp && row(t.followUp('').trim(), shortDate(c.followUp, lang))}
            {c.quote && <p className="rounded-lg bg-white p-2 text-[14px] italic ring-1 ring-line">“{c.quote}”</p>}
            {c.balanceBefore !== undefined && c.balanceAfter !== undefined && row(t.balance, `${formatINR(c.balanceBefore)} → ${formatINR(c.balanceAfter)}`)}
            {c.big && <p className="text-[14px] font-semibold text-amber-900">⚠ {formatINR(c.amount ?? 0)} &gt; {c.big.factor}× {formatINR(c.big.usual)}</p>}
          </div>
          {yesNo}
        </div>
      );
    }
    case 'buyers':
      return (
        <div className="pb-1">
          <p className="mb-2 text-[13px] font-semibold text-muted">{t.pickBuyer}</p>
          <div className="grid grid-cols-2 gap-2">
            {prompt.ids.map(id => <Btn key={id} tone="soft" size="sm" className="min-h-12 text-[15px]" onClick={() => void s.pickBuyer(id)}>{name(id)}</Btn>)}
          </div>
        </div>
      );
    case 'newBuyer':
      return (
        <div className="grid grid-cols-1 gap-2 pb-1">
          <Btn tone="primary" size="lg" onClick={() => void s.answerNewBuyer(true)}>{t.addNewBuyer(prompt.name)}</Btn>
          <Btn onClick={() => void s.answerNewBuyer(false)}>{t.otherBuyer}</Btn>
        </div>
      );
    case 'amount':
      return prompt.keypad ? <Keypad label={t.enterAmount} onSubmit={n => void s.pickAmount(n)} /> : <KeypadToggle label={t.enterAmount} onSubmit={n => void s.pickAmount(n)} />;
    case 'choose-amount':
      return (
        <div className="pb-1">
          <p className="mb-2 text-[13px] font-semibold text-muted">{t.chooseAmount}</p>
          <div className="grid grid-cols-2 gap-2">{prompt.options.map(v => <Btn key={v} tone="soft" size="lg" className="tabular-nums" onClick={() => void s.pickAmount(v)}>{formatINR(v)}</Btn>)}</div>
        </div>
      );
    case 'days':
      return (
        <div className="space-y-2 pb-1">
          <p className="text-[13px] font-semibold text-muted">{t.pickDays}</p>
          <div className="grid grid-cols-5 gap-2">{prompt.options.map(d => <Btn key={d} tone="soft" size="sm" className="min-h-12" onClick={() => void s.pickDays(d)}>{d}</Btn>)}</div>
          {prompt.keypad && <Keypad label={t.pickDays} suffix={t.daysUnit} onSubmit={n => void s.pickDays(n)} />}
        </div>
      );
    case 'dates':
      return (
        <div className="pb-1">
          <p className="mb-2 text-[13px] font-semibold text-muted">{t.pickDate}</p>
          <div className="grid grid-cols-2 gap-2">{prompt.options.map(d => <Btn key={d} tone="soft" size="sm" className="min-h-12" onClick={() => void s.pickDate(d)}>{shortDate(d, lang)}</Btn>)}</div>
        </div>
      );
    case 'dispute':
      return yesNo;
    case 'quick':
      return (
        <div className="pb-1">
          <p className="mb-2 text-[13px] font-semibold text-muted">{t.quickTry}</p>
          <div className="grid grid-cols-2 gap-2">
            <Btn tone="soft" size="sm" className="min-h-12" onClick={() => void s.start('sale')}>{t.addSale}</Btn>
            <Btn tone="soft" size="sm" className="min-h-12" onClick={() => void s.start('payment')}>{t.payment}</Btn>
            <Btn tone="soft" size="sm" className="min-h-12" onClick={() => void s.askPending()}>{t.whoOwes}</Btn>
            <Btn tone="soft" size="sm" className="min-h-12" onClick={() => s.setTyping(true)}>{t.typeInstead}</Btn>
          </div>
        </div>
      );
  }
}

function KeypadToggle({ label, onSubmit }: { label: string; onSubmit(n: number): void }) {
  const [open, setOpen] = useState(false);
  return open ? <Keypad label={label} onSubmit={onSubmit} /> : <Btn className="w-full" onClick={() => setOpen(true)}>🔢 {label}</Btn>;
}
