import { useState } from 'react';
import { PanelRightOpen, X } from 'lucide-react';
import { useAppState } from './useStore';
import { Assistant } from './Assistant';
import { Home } from './screens/Home';
import { BuyerScreen } from './screens/BuyerScreen';
import { ImportScreen } from './screens/ImportScreen';
import { CallScreen, ReminderScreen } from './screens/ReminderScreen';
import { DisputeView } from './DisputeView';
import { ChangesPanel, DemoPanel } from './Panels';

/** Phone screen on the left, demo controls + "What changed" on the right (desktop); a drawer on mobile. */
export function App() {
  const st = useAppState();
  const [drawer, setDrawer] = useState(false);
  if (!st.ready) return <div className="grid h-full place-items-center text-white">Munshi…</div>;

  const screen = st.screen === 'buyer' && st.buyerId ? <BuyerScreen id={st.buyerId} />
    : st.screen === 'import' ? <ImportScreen />
    : st.screen === 'reminder' ? <ReminderScreen />
    : <Home />;

  return (
    <div className="min-h-full lg:flex lg:items-start lg:justify-center lg:gap-10 lg:p-8">
      <div className="relative h-dvh w-full overflow-hidden bg-paper lg:sticky lg:top-8 lg:h-[min(860px,calc(100dvh-64px))] lg:w-[400px] lg:shrink-0 lg:rounded-[40px] lg:shadow-[0_0_0_10px_#0b0b0c,0_0_0_12px_#57524d,0_30px_80px_rgba(0,0,0,.6)]" data-testid="phone">
        {st.screen === 'call' ? <CallScreen /> : (
          <>
            <main className="scroll-thin h-full overflow-y-auto px-4 pb-[300px] pt-2 lg:pt-4">{screen}</main>
            <Assistant />
          </>
        )}
        <button type="button" onClick={() => setDrawer(true)} className="absolute bottom-[42px] right-4 z-30 inline-flex min-h-11 items-center gap-1 rounded-full bg-ink px-3 text-[13px] font-semibold text-white shadow-lg lg:hidden" data-testid="open-drawer">
          <PanelRightOpen size={16} /> Demo
        </button>
      </div>

      <aside className="hidden w-[440px] shrink-0 space-y-4 lg:block" aria-label="Demo and what changed">
        <div>
          <h2 className="text-2xl font-bold text-white">Munshi</h2>
          <p className="text-[15px] leading-6 text-stone-300">Voice-first payment follow-up for small B2B suppliers. Speak Gujarati, Hindi or English — or tap and type. Every record Munshi touches is listed below.</p>
        </div>
        <DemoPanel />
        <ChangesPanel />
      </aside>

      {drawer && (
        <div className="fixed inset-0 z-40 bg-black/60 lg:hidden" onClick={() => setDrawer(false)}>
          <div className="absolute inset-x-0 bottom-0 max-h-[85dvh] space-y-3 overflow-y-auto rounded-t-3xl bg-stage p-4" onClick={e => e.stopPropagation()}>
            <div className="flex justify-end"><button type="button" onClick={() => setDrawer(false)} aria-label="Close" className="grid size-10 place-items-center rounded-xl text-white"><X /></button></div>
            <DemoPanel />
            <ChangesPanel />
          </div>
        </div>
      )}

      {st.disputeBuyerId && <DisputeView buyerId={st.disputeBuyerId} />}
    </div>
  );
}
