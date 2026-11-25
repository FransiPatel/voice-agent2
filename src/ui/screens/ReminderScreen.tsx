import { ArrowLeft, Check, MessageCircle, Pencil, Phone, PhoneOff, X } from 'lucide-react';
import { useAppState, useStore, useT } from '../useStore';
import { Btn } from '../components';

export function ReminderScreen() {
  const s = useStore(); const st = useAppState(); const t = useT();
  const r = st.reminder;
  if (!r) return null;
  const b = st.data.buyers.find(x => x.id === r.buyerId)!;
  return (
    <div className="flex flex-col gap-4 pb-4">
      <div className="sticky top-0 z-10 -mx-4 flex items-center gap-2 bg-paper/95 px-2 py-2 backdrop-blur">
        <button type="button" onClick={() => s.goHome()} aria-label={t.back} className="grid size-11 place-items-center rounded-xl"><ArrowLeft /></button>
        <h1 className="text-xl font-bold">{t.reminderTitle}</h1>
      </div>
      <p className="text-[15px] text-muted">{t.reminderTo(b.name, t.langTag[r.lang])}</p>

      {r.editing ? (
        <textarea value={r.text} onChange={e => s.reminderText(e.target.value)} rows={8} aria-label={t.reminderTitle}
          className="w-full rounded-2xl bg-white p-4 text-[16px] leading-7 ring-2 ring-brand" />
      ) : (
        <div className="rounded-2xl bg-[#efe7dd] p-3">
          <p className="whitespace-pre-line rounded-2xl rounded-br-sm bg-[#d9fdd3] p-3 text-[16px] leading-7 shadow-sm" data-testid="reminder-text">{r.text}</p>
        </div>
      )}

      {!r.approved ? (
        <div className="grid grid-cols-3 gap-2">
          <Btn tone="primary" onClick={() => s.reminderApprove()} data-testid="approve"><Check size={18} />{t.approve}</Btn>
          <Btn onClick={() => s.reminderEdit(!r.editing)}><Pencil size={18} />{r.editing ? t.done : t.edit}</Btn>
          <Btn tone="danger" onClick={() => void s.reminderCancel()}><X size={18} />{t.cancel}</Btn>
        </div>
      ) : (
        <div className="space-y-2">
          <p className="font-semibold text-brand-dark">{r.sentVia ? '✓' : ''} {t.approvedNote}</p>
          <Btn tone="primary" size="lg" className="w-full bg-[#1fa855] hover:bg-[#178a45]" onClick={() => void s.reminderWhatsApp()}><MessageCircle size={20} />{t.sendWhatsApp}</Btn>
          {!b.phone && <p className="text-[13px] text-muted">{t.noPhone}</p>}
          <Btn size="lg" className="w-full" onClick={() => void s.reminderCall()} data-testid="sim-call"><Phone size={20} />{t.simulatedCall}</Btn>
          {r.sentVia && <Btn tone="ghost" className="w-full" onClick={() => s.goHome()}>{t.done}</Btn>}
        </div>
      )}
    </div>
  );
}

export function CallScreen() {
  const st = useAppState(); const t = useT();
  const c = st.call;
  if (!c) return null;
  const b = st.data.buyers.find(x => x.id === c.buyerId)!;
  const status = c.status === 'dialing' ? t.callDialing : c.status === 'ended' ? t.callEnded : t.callConnected;
  return (
    <div className="flex h-full flex-col items-center gap-4 bg-[#10231c] px-5 py-6 text-white" data-testid="call-screen">
      <span className="rounded-md bg-amber-400 px-3 py-1 text-sm font-bold tracking-widest text-black">{t.simulated}</span>
      <div className="mt-4 grid size-24 place-items-center rounded-full bg-white/10 text-4xl font-bold">{b.name[0]}</div>
      <h1 className="text-center text-2xl font-semibold">{b.name}</h1>
      <p className="text-white/70">{status}</p>
      <div className="w-full flex-1 space-y-3 overflow-y-auto">
        {c.lines.map((l, i) => (
          <div key={i} className={`rounded-2xl p-3 text-[15px] leading-6 ${l.who === 'munshi' ? 'bg-white/10' : 'bg-emerald-500/25 ring-1 ring-emerald-400'}`}>
            <p className="mb-1 text-[12px] font-semibold uppercase tracking-wide text-white/60">{l.who === 'munshi' ? t.callSays : t.callReply}</p>
            <p className="whitespace-pre-line">{l.text}</p>
          </div>
        ))}
      </div>
      <div className="grid size-16 place-items-center rounded-full bg-red-600" aria-hidden><PhoneOff /></div>
    </div>
  );
}
