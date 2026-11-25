import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import { App } from './App';
import { store } from './store';
import { registerSW } from 'virtual:pwa-register';

store.init();
registerSW({ immediate: true });
// a promise may break overnight: re-check the date whenever the app comes back to the foreground
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') store.refreshDay(); });
(window as unknown as { munshi: typeof store }).munshi = store;

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
