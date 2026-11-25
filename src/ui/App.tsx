import { useState } from 'react';
import { X } from 'lucide-react';
import { useAppState, useT } from './useStore';
import { Assistant } from './Assistant';
import { Home } from './screens/Home';
import { BuyerScreen } from './screens/BuyerScreen';
import { ImportScreen } from './screens/ImportScreen';
import { CallScreen, ReminderScreen } from './screens/ReminderScreen';
import { DisputeView } from './DisputeView';
import { ChangesPanel, DemoPanel } from './Panels';
import { DemoDrawerContext } from './demoDrawer';
import { DesignSystemPage } from './DesignSystemPage';

/** Phone screen on the left, demo controls + "What changed" on the right (desktop); a drawer on mobile. */
export function App() {
  const st = useAppState(); const t = useT();
  const [drawer, setDrawer] = useState(false);
  const [showDesign, setShowDesign] = useState(typeof window !== 'undefined' && window.location.hash === '#design');
  if (!st.ready) return <div className="grid h-full place-items-center text-muted">DueNote…</div>;

  const screen = showDesign ? <DesignSystemPage onClose={() => setShowDesign(false)} />
    : st.screen === 'buyer' && st.buyerId ? <BuyerScreen id={st.buyerId} />
    : st.screen === 'import' ? <ImportScreen />
    : st.screen === 'reminder' ? <ReminderScreen />
    : <Home onOpenDesign={() => setShowDesign(true)} />;

  return (
    <DemoDrawerContext.Provider value={() => setDrawer(true)}>
    <div className="min-h-full lg:flex lg:items-start lg:justify-center lg:gap-10 lg:p-8">
      <div className="relative h-dvh w-full overflow-hidden bg-paper lg:sticky lg:top-8 lg:h-[min(860px,calc(100dvh-64px))] lg:w-[400px] lg:shrink-0 lg:rounded-[40px] lg:shadow-[0_0_0_10px_#151833,0_0_0_12px_#3a3f6b,0_30px_80px_rgba(21,24,51,.28)]" data-testid="phone">
        {st.screen === 'call' ? <CallScreen /> : (
          <>
            <main className="scroll-thin h-full overflow-y-auto px-4 pt-2 lg:pt-4" style={{ paddingBottom: showDesign ? '24px' : 'calc(var(--dock-h, 190px) + 16px)' }} data-testid="main-scroll">{screen}</main>
            {!showDesign && <Assistant />}
          </>
        )}
      </div>

      <aside className="hidden w-[440px] shrink-0 space-y-4 lg:block" aria-label="Demo and what changed">
        <div>
          <h2 className="text-[18px] font-bold text-ink">{t.appName}</h2>
          <p className="text-[15px] leading-6 text-muted" data-testid="intro">{t.intro}</p>
        </div>
        <DemoPanel onOpenDesign={() => setShowDesign(v => !v)} />
        <ChangesPanel />
      </aside>

      {drawer && (
        <div className="fixed inset-0 z-40 bg-black/60 lg:hidden" onClick={() => setDrawer(false)}>
          <div className="absolute inset-x-0 bottom-0 max-h-[85dvh] space-y-3 overflow-y-auto rounded-t-3xl bg-page p-4" onClick={e => e.stopPropagation()}>
            <div className="flex justify-end"><button type="button" onClick={() => setDrawer(false)} aria-label="Close" className="grid size-10 place-items-center rounded-xl text-ink"><X /></button></div>
            <DemoPanel onOpenDesign={() => { setShowDesign(v => !v); setDrawer(false); }} />
            <ChangesPanel />
          </div>
        </div>
      )}

      {st.disputeBuyerId && <DisputeView buyerId={st.disputeBuyerId} />}
    </div>
    </DemoDrawerContext.Provider>
  );
}
