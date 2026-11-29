import { ArrowLeft, Check, MessageCircle, Pencil, X } from 'lucide-react';
import { formatIndianMobile } from '../../domain/phone';
import { useAppState, useStore, useT } from '../useStore';
import { Btn } from '../components';

/** Draft → Approve / Edit / Cancel → "Send on WhatsApp" (a wa.me link the owner sends from their own WhatsApp). */
export function ReminderScreen() {
  const s = useStore(); const st = useAppState(); const t = useT();
  const r = st.reminder;
  if (!r) return null;
  const b = st.data.buyers.find(x => x.id === r.buyerId)!;
  const url = s.reminderUrl();
  return (
    <div className="flex flex-col gap-4 pb-4">
      <div className="sticky top-0 z-10 -mx-4 flex items-center gap-2 bg-paper/95 px-2 py-2 backdrop-blur">
        <button type="button" onClick={() => s.goHome()} aria-label={t.back} className="grid size-11 place-items-center rounded-xl"><ArrowLeft /></button>
        <h1 className="text-xl font-bold">{t.reminderTitle}</h1>
      </div>
      <p className="text-[15px] text-muted">{t.reminderTo(b.name, t.langTag[r.lang])}</p>

      {r.editing ? (
        <textarea value={r.text} onChange={e => s.reminderText(e.target.value)} rows={8} aria-label={t.reminderTitle}
          className="w-full rounded-2xl bg-card p-4 text-[16px] leading-7 ring-2 ring-brand" />
      ) : (
        <div className="rounded-2xl bg-chip p-3">
          <p className="whitespace-pre-line rounded-2xl rounded-br-sm bg-green-soft p-3 text-[16px] leading-7 shadow-sm" data-testid="reminder-text">{r.text}</p>
        </div>
      )}

      {!r.approved ? (
        <div className="grid grid-cols-3 gap-2">
          <Btn tone="primary" onClick={() => s.reminderApprove()} data-testid="approve"><Check size={18} />{t.approve}</Btn>
          <Btn onClick={() => s.reminderEdit(!r.editing)}><Pencil size={18} />{r.editing ? t.done : t.edit}</Btn>
          <Btn tone="danger" onClick={() => void s.reminderCancel()} data-testid="reminder-cancel"><X size={18} />{t.cancel}</Btn>
        </div>
      ) : (
        <div className="space-y-2">
          <p className="font-semibold text-ink">{r.opened ? `✓ ${t.openedNote}` : t.approvedNote}</p>
          {url && (
            <a href={url} target="_blank" rel="noopener" onClick={() => void s.reminderOpened()} data-testid="send-whatsapp"
              className="inline-flex min-h-14 w-full items-center justify-center gap-2 rounded-xl bg-green px-5 text-[17px] font-bold text-white shadow-sm hover:opacity-90 active:scale-[0.99]">
              <MessageCircle size={20} />{t.sendWhatsApp}
            </a>
          )}
          <p className="text-[13px] text-muted" data-testid="whatsapp-to">{b.phone ? t.sendingTo(formatIndianMobile(b.phone)) : t.noPhone}</p>
          {r.opened
            ? <Btn tone="ghost" className="w-full" onClick={() => s.goHome()}>{t.done}</Btn>
            : <Btn tone="ghost" className="w-full" onClick={() => void s.reminderCancel()}><X size={18} />{t.cancel}</Btn>}
        </div>
      )}
    </div>
  );
}
