import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import { Store } from './app/store';
import { LocalStorageRepository } from './data/repository';
import { WebSpeechInput, WebSpeechOutput, SilentSpeechOutput } from './voice/webSpeech';
import { browserPlatform } from './ui/platform';
import { StoreContext } from './ui/useStore';
import { App } from './ui/App';

const speechOut = new WebSpeechOutput();
const store = new Store({
  repo: new LocalStorageRepository(),
  speechIn: new WebSpeechInput(),
  speechOut: speechOut.supported ? speechOut : new SilentSpeechOutput(),
  ...browserPlatform,
  defaultLang: 'gu',
});
void store.init();
// handy for debugging in the console
(window as unknown as { duenote: Store }).duenote = store;

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <StoreContext.Provider value={store}>
      <App />
    </StoreContext.Provider>
  </StrictMode>,
);
