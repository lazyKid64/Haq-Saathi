import { useI18n } from '../i18n/context';

/** 5-segment step indicator; segments up to `current` are filled green. */
export function ProgressBar({ current, total = 5 }: { current: number; total?: number }) {
  const { t } = useI18n();
  const label = t('common.step_of', { current, total });
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={1}
      aria-valuemax={total}
      aria-valuenow={current}
      className="flex gap-1.5 px-4 py-3 framed:py-2"
    >
      {Array.from({ length: total }, (_, i) => (
        <span
          key={i}
          className={`h-2 flex-1 rounded-full ${i < current ? 'bg-green' : 'bg-border'}`}
        />
      ))}
    </div>
  );
}
