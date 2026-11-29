import { Icon } from './icons';

/** Eligible scheme: icon, localized name, one-line benefit, saffron Apply button. */
export function SchemeCard({
  icon,
  name,
  benefit,
  applyLabel,
  onApply,
  note,
  testId,
}: {
  icon: string;
  name: string;
  benefit: string;
  applyLabel: string;
  onApply?: () => void;
  note?: string;
  testId?: string;
}) {
  return (
    <article
      className="flex items-center gap-3 rounded-card bg-white p-4 shadow-soft framed:px-3 framed:py-2.5"
      data-testid="scheme-card"
    >
      <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-green-tint text-green framed:h-10 framed:w-10 framed:[&_svg]:h-6 framed:[&_svg]:w-6">
        <Icon name={icon} size={30} />
      </div>
      <div className="min-w-0 flex-1">
        <h3 className="break-words text-lg font-extrabold leading-tight text-ink framed:text-base">
          {name}
        </h3>
        <p className="mt-0.5 break-words text-sm leading-snug text-ink-2">{benefit}</p>
        {note && <p className="mt-1 break-words text-xs leading-snug text-muted">{note}</p>}
      </div>
      {onApply && (
        <button
          type="button"
          onClick={onApply}
          data-testid={testId}
          className="inline-flex min-h-[48px] max-w-[40%] framed:min-h-[44px] framed:px-3 shrink-0 items-center justify-center rounded-full bg-saffron px-4 text-base font-extrabold leading-tight text-ink shadow-soft hover:brightness-95"
        >
          <span className="[overflow-wrap:anywhere]">{applyLabel}</span>
        </button>
      )}
    </article>
  );
}
