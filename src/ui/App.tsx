import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { useAppState, useT } from './useStore';
import { Assistant } from './Assistant';
import { Home } from './screens/Home';
import { BuyerScreen } from './screens/BuyerScreen';
import { ImportScreen } from './screens/ImportScreen';
import { ReminderScreen } from './screens/ReminderScreen';
import { DisputeView } from './DisputeView';
import { ChangesPanel, DemoPanel } from './Panels';
import { DemoDrawerContext } from './demoDrawer';
import { DesignSystemPage } from './DesignSystemPage';
import { ActionGlow } from './motion';

/** Logical size of the phone on desktop: a common modern phone (390 × 844 CSS px). */
const PHONE = { w: 390, h: 844 };
/** Space kept above and below the phone (page padding, which also holds the bezel ring). */
const PHONE_MARGIN = 64;

/**
 * On desktop the phone keeps real phone proportions and is scaled down as a whole to fit short windows,
 * instead of getting shorter and looking wide. Returns null on phones/tablets (the app is full screen there).
 */
function usePhoneScale(): number | null {
  const calc = () => (typeof window === 'undefined' || window.innerWidth < 1024 ? null : Math.min(1, (window.innerHeight - PHONE_MARGIN) / PHONE.h));
  const [scale, setScale] = useState(calc);
  useEffect(() => {
    const onResize = () => setScale(calc());
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  return scale;
}

/** Phone screen on the left, demo controls + "What changed" on the right (desktop); a drawer on mobile. */
export function App() {
  const st = useAppState(); const t = useT();
  const scale = usePhoneScale();
  const [drawer, setDrawer] = useState(false);
  const [showDesign, setShowDesign] = useState(typeof window !== 'undefined' && window.location.hash === '#design');
  if (!st.ready) return <div className="grid h-full place-items-center text-muted">DueNote…</div>;

  const screen = showDesign ? <DesignSystemPage onClose={() => setShowDesign(false)} />
    : st.screen === 'buyer' && st.buyerId ? <BuyerScreen id={st.buyerId} />
    : st.screen === 'import' ? <ImportScreen />
    : st.screen === 'reminder' ? <ReminderScreen />
    : <Home />;

  const phone = (
    <div className="relative h-dvh w-full overflow-hidden bg-paper lg:rounded-[44px] lg:shadow-[0_0_0_10px_#151833,0_0_0_12px_#3a3f6b,0_30px_80px_rgba(21,24,51,.28)]" data-testid="phone"
      style={scale ? { width: PHONE.w, height: PHONE.h, transform: `scale(${scale})`, transformOrigin: 'top left' } : undefined}>
      <main className="scroll-thin h-full overflow-y-auto px-4" style={{ paddingBottom: showDesign ? '24px' : 'calc(var(--dock-h, 190px) + 16px)' }} data-testid="main-scroll">{screen}</main>
      {!showDesign && <Assistant />}
      <ActionGlow />
    </div>
  );

  return (
    <DemoDrawerContext.Provider value={() => setDrawer(true)}>
    <div className="min-h-full lg:flex lg:items-start lg:justify-center lg:gap-10 lg:p-8">
      {scale
        ? <div className="sticky top-8 shrink-0" style={{ width: PHONE.w * scale, height: PHONE.h * scale }}>{phone}</div>
        : phone}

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
