import { useEffect, useRef, useState } from 'react';
import { Check, Keyboard, Lightbulb, Mic, Send, Square, Undo2, X } from 'lucide-react';
import { formatINR } from '../domain/money';
import { EXAMPLE_PHRASES, shortDate, fullDate } from '../app/i18n';
import { promptFor, type Prompt } from '../app/prompt';
import { useAppState, useStore, useT } from './useStore';
import { Btn, Keypad, TranscriptView, Wave } from './components';
import { colorOf, SavedCheck } from './motion';

/** Bottom area: the assistant strip (greeting / reply / prompt), then the dock [type] [mic] [examples]. */
export function Assistant() {
  const s = useStore(); const st = useAppState(); const t = useT();
  const [text, setText] = useState('');
  const [showEx, setShowEx] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const prompt = promptFor(st.dialog, st.data);
  const expanded = !!prompt || st.listening || !!st.interim;

  // tell the screen how tall the strip + dock is, so the list can scroll fully above it
  useEffect(() => {
    const el = box.current, host = el?.parentElement; if (!el || !host) return;
    const set = () => host.style.setProperty('--dock-h', `${el.offsetHeight}px`);
    set(); const ro = new ResizeObserver(set); ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    <div ref={box} className="dock-backdrop absolute inset-x-0 bottom-0 z-20 flex flex-col" data-testid="assistant">
      {st.undo && (
        <div key={st.undo.entryId} className="anim-pop glass-dark mx-3 mb-2 flex items-center justify-between gap-2 rounded-2xl px-4 py-2.5 text-card" role="status">
          <span className="flex min-w-0 items-center gap-2 text-[14.5px] font-medium">
            <SavedCheck color={colorOf(st.changes.find(c => c.id === st.undo!.entryId)?.action)} />
            <span className="truncate">{t.savedToast} · {st.undo.label}</span>
          </span>
          <button type="button" onClick={() => void s.undo()} className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-lg px-3 font-bold text-kesar hover:bg-white/10" data-testid="undo"><Undo2 size={16} />{t.undo}</button>
        </div>
      )}
      {st.toast && <div key={st.toast} className="anim-pop glass mx-3 mb-2 rounded-2xl px-3 py-2 text-[14px] font-medium text-kesar-ink">{st.toast}</div>}

      <div className={`relative flex flex-col transition-[border-radius,margin] duration-300 ${st.listening ? 'listening-aura' : ''} ${expanded || showEx ? 'glass glass-strong rounded-t-[32px] max-h-[82vh]' : 'glass mx-3 mb-2 rounded-[28px]'}`}>
        <div className="scroll-thin space-y-2 overflow-y-auto px-4 pt-3">
          {st.reply && (
            <div className="flex items-start gap-2.5" data-testid="reply">
              <span className={`grid size-8 shrink-0 place-items-center rounded-full bg-ink text-sm font-bold text-white transition-shadow ${st.speaking ? 'mic-glow' : ''}`}>{t.assistant[0]}</span>
              <p key={st.reply.display} className={`anim-rise min-w-0 flex-1 whitespace-pre-line pt-1 text-[15px] font-semibold leading-6 [text-wrap:balance] ${expanded ? '' : 'line-clamp-2'}`} aria-live="polite" data-testid="reply-text">{st.reply.display}</p>
              {prompt && <button type="button" onClick={() => void s.cancel()} aria-label={t.cancel} className="grid size-11 shrink-0 place-items-center rounded-lg text-muted hover:bg-chip"><X size={20} /></button>}
            </div>
          )}
          {st.interim !== null && st.interim !== undefined && (
            <div className="anim-fade flex items-center gap-2 rounded-xl bg-white/70 px-3 py-2 text-[17px] text-muted ring-1 ring-line" data-testid="live-transcript">{st.listening && <Wave />}<span className="min-w-0 flex-1 text-ink font-medium">{st.interim || t.listening}</span></div>
          )}
          {st.transcript && st.interim === null && expanded && <TranscriptView key={st.transcript.text} tr={st.transcript} />}
          {prompt && <div key={promptKey(prompt)} className="anim-pop"><PromptView prompt={prompt} /></div>}
          {showEx && (
            <div data-testid="examples" className="anim-rise pb-1">
              <p className="mb-2 text-[13px] font-bold uppercase tracking-wider text-muted">{t.examplesTitle}</p>
              <div className="flex flex-col items-start gap-2 pb-1">
                {EXAMPLE_PHRASES.map(ex => (
                  <button key={ex} type="button" onClick={() => { setShowEx(false); s.submitText(ex); }}
                    className="max-w-full rounded-full bg-chip px-4 py-2 text-left text-[14.5px] leading-snug text-ink ring-1 ring-line hover:bg-line/40">{ex}</button>
                ))}
              </div>
            </div>
          )}
        </div>

        {st.typing && (
          <form className="flex gap-2 px-4 pt-3" onSubmit={e => { e.preventDefault(); s.submitText(text); setText(''); }}>
            <input value={text} onChange={e => setText(e.target.value)} placeholder={t.typeHere} aria-label={t.typeInstead} autoFocus
              className="min-h-12 min-w-0 flex-1 rounded-xl bg-paper px-3 text-[16px] ring-1 ring-line" data-testid="type-input" />
            <Btn tone="primary" type="submit" aria-label={t.send}><Send size={18} /></Btn>
          </form>
        )}

        <div className="grid grid-cols-3 items-center px-5 pb-3 pt-2" data-testid="dock">
          <DockCell label={t.dockType}>
            <button type="button" onClick={() => s.setTyping(!st.typing)} aria-pressed={st.typing} aria-label={t.typeInstead} title={t.typeInstead} data-testid="kb"
              className={`grid size-12 place-items-center rounded-full ring-1 ${st.typing ? 'bg-ink text-white ring-ink' : 'bg-card text-ink ring-line hover:bg-chip'}`}><Keyboard size={21} /></button>
          </DockCell>
          <DockCell label={st.listening ? t.listening : t.dockSpeak} strong>
            <button type="button" onClick={() => s.micTap()} aria-label={st.listening ? t.stop : t.tapToSpeak}
              className={`relative grid size-16 place-items-center rounded-full bg-kesar text-white shadow-lg active:scale-95 transition-[transform,box-shadow] duration-200 ${st.listening ? 'mic-ring mic-glow scale-105' : ''}`} data-testid="mic">
              {st.listening ? <Square size={24} fill="currentColor" /> : <Mic size={30} />}
            </button>
          </DockCell>
          <DockCell label={t.dockExamples}>
            <button type="button" onClick={() => setShowEx(v => !v)} aria-pressed={showEx} aria-label={t.dockExamples} title={t.dockExamples} data-testid="examples-btn"
              className={`grid size-12 place-items-center rounded-full ring-1 ${showEx ? 'bg-ink text-white ring-ink' : 'bg-card text-ink ring-line hover:bg-chip'}`}><Lightbulb size={21} /></button>
          </DockCell>
        </div>
      </div>
    </div>
  );
}

/** Re-run the entrance animation only when the kind of question changes (not on every keypad press). */
function promptKey(p: NonNullable<Prompt>): string {
  return p.kind === 'confirm' ? `confirm-${p.card.kind}-${p.card.big ? 'big' : ''}` : p.kind;
}

/** One dock column: a 64px-tall slot for the button, then the label, so all three labels share a baseline. */
function DockCell({ label, children, strong }: { label: string; children: React.ReactNode; strong?: boolean }) {
  return (
    <div className="flex flex-col items-center gap-1">
      <div className="flex h-16 items-center">{children}</div>
      <span className={`text-[12.5px] font-semibold leading-none ${strong ? 'text-kesar font-bold' : 'text-muted'}`} data-testid="dock-label">{label}</span>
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
          <div className={`space-y-2 rounded-2xl p-4 ring-1 ${c.big ? 'bg-kesar-soft ring-kesar/40' : 'bg-paper ring-line'}`} data-testid="confirm-card">
            {row(t.field.buyerName, c.buyer + (c.newBuyer ? ` (${t.rowNewBuyer})` : ''), 'text-ink text-[17px] font-bold')}
            {c.amount !== undefined && row(t.amount, formatINR(c.amount), 'text-2xl tabular-nums font-bold text-ink')}
            {c.creditDays !== undefined && row(t.creditDays, String(c.creditDays))}
            {c.dueDate && row(t.dueDate, fullDate(c.dueDate, lang))}
            {c.promiseDate && row(t.promise, shortDate(c.promiseDate, lang), 'text-blue font-semibold')}
            {c.followUp && row(t.followUp('').trim(), shortDate(c.followUp, lang))}
            {c.quote && <p className="rounded-lg bg-card p-2 text-[14px] italic ring-1 ring-line">“{c.quote}”</p>}
            {c.balanceBefore !== undefined && c.balanceAfter !== undefined && row(t.balance, `${formatINR(c.balanceBefore)} → ${formatINR(c.balanceAfter)}`)}
            {c.big && <p className="text-[14px] font-semibold text-kesar-ink">⚠ {formatINR(c.amount ?? 0)} &gt; {c.big.factor}× {formatINR(c.big.usual)}</p>}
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
      return <NewBuyerForm name={prompt.name} />;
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

/** New buyer: name from the sentence, optional Indian mobile (validated). Saying "haan" also adds them, without a phone. */
function NewBuyerForm({ name }: { name: string }) {
  const s = useStore(); const t = useT();
  const [phone, setPhone] = useState(''); const [error, setError] = useState(false);
  const add = async () => { const ok = await s.answerNewBuyer(true, phone); setError(!ok); };
  return (
    <form className="grid grid-cols-1 gap-2 pb-1" onSubmit={e => { e.preventDefault(); void add(); }} noValidate data-testid="new-buyer-form">
      <label className="text-[13.5px] font-semibold text-ink">{t.phoneOptional}
        <input type="tel" inputMode="tel" value={phone} placeholder={t.phonePlaceholder} onChange={e => { setPhone(e.target.value); setError(false); }} aria-invalid={error}
          className={`mt-1 min-h-12 w-full rounded-xl bg-paper px-3 text-[16px] ring-1 ${error ? 'ring-red' : 'ring-line'}`} data-testid="new-buyer-phone" />
      </label>
      {error && <p role="alert" className="text-[13.5px] font-semibold text-red">{t.phoneInvalid}</p>}
      <Btn tone="primary" size="lg" type="submit" data-testid="new-buyer-add">{t.addNewBuyer(name)}</Btn>
      <Btn type="button" onClick={() => void s.answerNewBuyer(false)}>{t.otherBuyer}</Btn>
    </form>
  );
}

function KeypadToggle({ label, onSubmit }: { label: string; onSubmit(n: number): void }) {
  const [open, setOpen] = useState(false);
  return open ? <Keypad label={label} onSubmit={onSubmit} /> : <Btn className="w-full" onClick={() => setOpen(true)}>🔢 {label}</Btn>;
}
