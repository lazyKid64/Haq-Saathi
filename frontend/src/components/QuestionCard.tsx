import { Icon } from './icons';
import { ReplayButton } from './ReplayButton';

/** One big icon + one big question + hint + replay. */
export function QuestionCard({
  icon,
  question,
  hint,
  counter,
}: {
  icon: string;
  question: string;
  hint?: string;
  counter?: string;
}) {
  return (
    <section
      data-testid="question-card"
      className="flex flex-col items-center rounded-card-lg bg-white px-5 py-6 text-center shadow-soft framed:py-3"
    >
      {counter && (
        <p className="text-sm font-bold uppercase tracking-wider text-muted">{counter}</p>
      )}
      <div className="mt-3 flex h-20 w-20 items-center justify-center rounded-full bg-saffron-tint text-saffron-text framed:mt-2 framed:h-12 framed:w-12 framed:[&_svg]:h-7 framed:[&_svg]:w-7">
        <Icon name={icon} size={44} />
      </div>
      <h2 className="mt-4 break-words text-[clamp(1.5rem,7vw,1.875rem)] font-extrabold leading-tight text-ink framed:mt-2 framed:text-2xl">
        {question}
      </h2>
      {hint && (
        <p className="mt-2 break-words text-base text-ink-2 framed:mt-1 framed:text-sm">{hint}</p>
      )}
      <ReplayButton text={question} className="mt-4 framed:mt-2" />
    </section>
  );
}
