/**
 * Build-time prerender of the landing page (/). The HTML is served ready-made so a
 * slow phone can paint the hero before the JavaScript arrives; the client app then
 * takes over (createRoot replaces the same markup). Run by scripts/prerender.mjs.
 */
import { renderToString } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { VoiceProvider } from './hooks/VoiceProvider';
import { I18nProvider } from './i18n/I18nProvider';
import LandingScreen from './screens/LandingScreen';

export function render(): string {
  return renderToString(
    <MemoryRouter initialEntries={['/']}>
      <I18nProvider>
        <VoiceProvider>
          <LandingScreen />
        </VoiceProvider>
      </I18nProvider>
    </MemoryRouter>,
  );
}
