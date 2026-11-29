import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import { VoiceProvider } from './hooks/VoiceProvider';
import { I18nProvider } from './i18n/I18nProvider';
import { isLangCode } from './i18n/languages';
import './fonts';
import './index.css';

// Other scripts' fonts load once the page is up and the browser is idle.
const loadScriptFonts = () => void import('./fonts-scripts');
const whenIdle = () => {
  // requestIdleCallback is missing on older Safari: fall back to a short timeout.
  const ric = (window as { requestIdleCallback?: Window['requestIdleCallback'] })
    .requestIdleCallback;
  if (ric) ric(loadScriptFonts, { timeout: 2000 });
  else setTimeout(loadScriptFonts, 300);
};
if (document.readyState === 'complete') whenIdle();
else window.addEventListener('load', whenIdle, { once: true });

const rootEl = document.getElementById('root');
if (!rootEl) throw new Error('Root element #root not found');

// ?lang=ta opens the app directly in that language (demo links, tests); not persisted.
const urlLang = new URLSearchParams(window.location.search).get('lang');

createRoot(rootEl).render(
  <StrictMode>
    <BrowserRouter>
      <I18nProvider initialLang={isLangCode(urlLang) ? urlLang : undefined}>
        <VoiceProvider>
          <App />
        </VoiceProvider>
      </I18nProvider>
    </BrowserRouter>
  </StrictMode>,
);
