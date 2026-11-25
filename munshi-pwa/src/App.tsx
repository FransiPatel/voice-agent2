import { useStore } from './store';
import { Home } from './ui/Home';
import { Onboarding } from './ui/Onboarding';
import { AllBuyers, PayForm, RemindPicker, SaleForm, SettingsSheet } from './ui/Sheets';
import { EvidenceFile } from './ui/Evidence';

export function App() {
  const st = useStore();
  if (!st.ready) return null;
  const onboarding = !st.data.source || st.reimport;
  return (
    <div className="mx-auto h-dvh w-full max-w-[420px] md:my-0 md:flex md:h-dvh md:items-center">
      <div className="relative h-full w-full overflow-hidden bg-app md:h-[min(880px,calc(100dvh-32px))] md:rounded-[28px] md:border md:border-line md:shadow-[0_20px_60px_rgba(21,24,51,.18)]" data-testid="app">
        {onboarding ? <Onboarding /> : <Home />}
        {!onboarding && st.sheet === 'sale' && <SaleForm />}
        {!onboarding && st.sheet === 'pay' && <PayForm />}
        {!onboarding && st.sheet === 'remind' && <RemindPicker />}
        {!onboarding && st.sheet === 'all' && <AllBuyers />}
        {!onboarding && st.sheet === 'settings' && <SettingsSheet />}
      </div>
      {st.evidenceFor && <EvidenceFile id={st.evidenceFor} />}
    </div>
  );
}
