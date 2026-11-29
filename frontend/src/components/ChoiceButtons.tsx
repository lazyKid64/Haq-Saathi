/** Big tappable options for enum questions (house type, marital status, …). */
export function ChoiceButtons({
  options,
  onChoose,
  disabled,
}: {
  options: Array<{ value: string; label: string }>;
  onChoose: (value: string) => void;
  disabled?: boolean;
}) {
  return (
    <div className="grid w-full grid-cols-2 gap-3 framed:gap-2">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          disabled={disabled}
          onClick={() => onChoose(o.value)}
          data-testid={`choice-${o.value}`}
          className="min-h-[64px] break-words framed:min-h-[52px] framed:text-base rounded-card border-[2.5px] border-green/40 bg-white px-3 py-2 text-lg font-bold leading-tight text-ink shadow-soft hover:border-green active:scale-[0.98] disabled:opacity-50"
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
