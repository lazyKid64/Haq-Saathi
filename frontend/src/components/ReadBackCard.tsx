import { ReplayButton } from './ReplayButton';
import { YesNoButtons } from './YesNoButtons';

/** The field being confirmed: saffron-bordered card, label, spoken sentence, replay, Yes/No. */
export function ReadBackCard({
  label,
  sentence,
  unsure,
  onYes,
  onNo,
  disabled,
}: {
  /** e.g. "NAME" or "NAME · not sure". */
  label: string;
  sentence: string;
  unsure?: boolean;
  onYes: () => void;
  onNo: () => void;
  disabled?: boolean;
}) {
  return (
    <section
      data-testid="readback-card"
      className={`rounded-card border-[2.5px] bg-white p-4 shadow-soft ${unsure ? 'border-saffron' : 'border-saffron/60'}`}
    >
      <p
        className={`text-xs font-bold uppercase tracking-wider ${unsure ? 'text-saffron-text' : 'text-muted'}`}
      >
        {label}
      </p>
      <p className="mt-1 break-words text-xl font-bold leading-snug text-ink">{sentence}</p>
      <ReplayButton text={sentence} className="mt-3" />
      <div className="mt-4">
        <YesNoButtons onYes={onYes} onNo={onNo} size="md" disabled={disabled} />
      </div>
    </section>
  );
}
