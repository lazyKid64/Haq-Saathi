import { useI18n } from '../i18n/context';
import { useVoice } from '../hooks/voiceContext';
import { SpeakerIcon } from './icons';

/** "दोबारा सुनें" — repeats `text` if given, else the last line spoken. */
export function ReplayButton({ text, className = '' }: { text?: string; className?: string }) {
  const { t } = useI18n();
  const voice = useVoice();
  return (
    <button
      type="button"
      onClick={() => (text ? voice.speak(text) : voice.replay())}
      className={`inline-flex min-h-touch items-center gap-2 rounded-full border border-green/30 bg-green-tint px-4 py-2 text-sm font-semibold text-green hover:bg-green-soft ${className}`}
    >
      <SpeakerIcon size={20} />
      <span>{t('common.replay')}</span>
    </button>
  );
}
