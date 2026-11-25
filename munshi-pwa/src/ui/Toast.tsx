import { Check } from 'lucide-react';
import { store, useStore } from '../store';
import { t } from '../i18n';

/** "સેવ થયું · પાછું લો": sits in the layout just above the dock for 6 seconds, so it never covers what you type. */
export function Toast() {
  const st = useStore(), lang = st.data.settings.lang;
  if (!st.toast) return null;
  return (
    <div className="rise mx-4 mb-2 flex items-center gap-1 rounded-xl bg-ink py-1 pl-3 pr-1.5 text-app shadow-lg" role="status" data-testid="toast" key={st.toast}>
      <Check size={17} className="check-draw shrink-0 text-green" />
      <span className="ml-1 text-[14.5px] font-semibold">{t(lang, 'savedToast')}</span>
      <span aria-hidden className="text-[14.5px] opacity-60">·</span>
      <button type="button" onClick={() => store.undo()} data-testid="undo" className="min-h-11 rounded-lg px-2.5 text-[14.5px] font-bold text-gold">{t(lang, 'undoBtn')}</button>
    </div>
  );
}
