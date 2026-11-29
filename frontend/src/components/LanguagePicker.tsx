import { useCallback, useState } from 'react';
import { useSpeechRecognition } from '../hooks/useSpeechRecognition';
import { useVoice } from '../hooks/voiceContext';
import { useI18n } from '../i18n/context';
import { LANGUAGES, type LangCode } from '../i18n/languages';
import { matchLanguage } from '../lib/matchLanguage';
import { InfoNote } from './InfoNote';
import { MicButton } from './MicButton';

/**
 * 14 language tiles (2 columns) + "say your language" mic. Tapping a tile speaks
 * the language's name in that language (if the phone has that voice).
 * Voice selection listens in en-IN, then hi-IN on the next try.
 */
export function LanguagePicker({ onSelect }: { onSelect: (code: LangCode) => void }) {
  const { t, lang, chosen } = useI18n();
  const voice = useVoice();
  const [attempt, setAttempt] = useState(0);
  const [notCaught, setNotCaught] = useState(false);

  const choose = useCallback(
    (code: LangCode) => {
      const l = LANGUAGES.find((x) => x.code === code)!;
      voice.speak(l.native === 'Hinglish' ? 'Hinglish' : l.native, { lang: l.tts });
      onSelect(code);
    },
    [onSelect, voice],
  );

  const stt = useSpeechRecognition({
    lang: attempt % 2 === 0 ? 'en-IN' : 'hi-IN',
    silenceMs: 1500,
    noSpeechMs: 5000,
    onStart: () => voice.cancel(),
    onFinal: (text) => {
      const code = matchLanguage(text);
      if (code) {
        setNotCaught(false);
        choose(code);
      } else {
        setNotCaught(true);
        setAttempt((a) => a + 1);
      }
    },
  });

  return (
    <div className="flex flex-col gap-5 px-4 pb-8 pt-5 framed:gap-3 framed:pb-3 framed:pt-3">
      <div>
        <h1 className="break-words text-[28px] font-extrabold leading-tight text-ink framed:text-2xl">
          {t('lang.title')}
        </h1>
        <p className="mt-1 break-words text-base text-muted framed:text-sm">
          {lang === 'en' ? t('lang.subtitle') : `Choose your language · ${t('lang.subtitle')}`}
        </p>
      </div>

      <div
        className="grid grid-cols-2 gap-3 framed:grid-cols-3 framed:gap-2"
        data-testid="language-grid"
      >
        {LANGUAGES.map((l) => {
          const selected = chosen && l.code === lang;
          return (
            <button
              key={l.code}
              type="button"
              lang={l.code === 'hinglish' ? 'hi-Latn' : l.code}
              dir={l.dir}
              onClick={() => choose(l.code)}
              aria-current={selected ? 'true' : undefined}
              data-testid={`lang-${l.code}`}
              className={`flex min-h-[60px] flex-col items-start justify-center rounded-2xl px-4 py-2.5 text-start framed:min-h-[56px] framed:px-3 framed:py-1.5 shadow-soft transition-colors ${
                selected
                  ? 'border-[2.5px] border-green bg-green-tint'
                  : 'border-[2.5px] border-transparent bg-white hover:border-green/30'
              }`}
            >
              <span className="w-full break-words text-xl font-bold leading-tight text-ink framed:text-lg">
                {l.native}
              </span>
              <span className="w-full break-words text-xs text-muted">{l.english}</span>
            </button>
          );
        })}
      </div>

      {stt.supported ? (
        <div className="flex items-center gap-3 rounded-card bg-white p-3 shadow-soft framed:py-1">
          <MicButton
            size={72}
            state={stt.status === 'listening' ? 'listening' : 'idle'}
            onClick={() => (stt.status === 'listening' ? stt.stop() : stt.start())}
          />
          <p className="min-w-0 flex-1 break-words text-sm text-ink-2" aria-live="polite">
            {stt.status === 'listening'
              ? stt.transcript || t('lang.listening')
              : t('lang.voice_hint')}
          </p>
        </div>
      ) : null}
      {(notCaught || (stt.status === 'error' && stt.error)) && (
        <InfoNote tone="warning" testId="lang-not-caught">
          {t('lang.not_caught')}
        </InfoNote>
      )}
    </div>
  );
}
