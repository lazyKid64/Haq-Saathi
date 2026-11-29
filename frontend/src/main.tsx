import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import { VoiceProvider } from './hooks/VoiceProvider';
import { I18nProvider } from './i18n/I18nProvider';
import { isLangCode } from './i18n/languages';
import './fonts';
import './index.css';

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
