import { ReplayButton } from './ReplayButton';

/** The app's spoken prompt as a card, with a replay button. */
export function PromptCard({
  title,
  subtitle,
  speakText,
}: {
  title: string;
  subtitle?: string;
  /** What "Listen again" says (defaults to the last spoken line). */
  speakText?: string;
}) {
  return (
    <section className="rounded-card bg-white p-5 shadow-soft framed:p-4">
      <h2 className="break-words text-2xl font-extrabold leading-tight text-ink framed:text-xl">
        {title}
      </h2>
      {subtitle && (
        <p className="mt-2 break-words text-base leading-relaxed text-ink-2 framed:mt-1 framed:text-sm">
          {subtitle}
        </p>
      )}
      <ReplayButton text={speakText} className="mt-4 framed:mt-2" />
    </section>
  );
}
