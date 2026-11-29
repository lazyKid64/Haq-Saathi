import { ReplayButton } from './ReplayButton';
import { DocumentIcon } from './icons';

/** "Take these papers" card: icon + document name rows. */
export function DocumentList({
  title,
  items,
  speakText,
}: {
  title: string;
  items: string[];
  speakText?: string;
}) {
  return (
    <section className="rounded-card bg-white p-4 shadow-soft" data-testid="document-list">
      <h3 className="break-words text-lg font-extrabold text-ink">{title}</h3>
      <ul className="mt-2 divide-y divide-border">
        {items.map((d) => (
          <li key={d} className="flex items-center gap-3 py-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-stone text-ink-2">
              <DocumentIcon size={22} />
            </span>
            <span className="min-w-0 flex-1 break-words text-base text-ink">{d}</span>
          </li>
        ))}
      </ul>
      {speakText && <ReplayButton text={speakText} className="mt-2" />}
    </section>
  );
}
