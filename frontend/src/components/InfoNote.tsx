import type { ReactNode } from 'react';
import { AlertIcon, InfoIcon } from './icons';

/** Grey note (missing info, disclaimers) or amber warning. Optional action. */
export function InfoNote({
  children,
  tone = 'info',
  action,
  testId,
}: {
  children: ReactNode;
  tone?: 'info' | 'warning';
  action?: { label: string; onClick: () => void };
  testId?: string;
}) {
  const styles = tone === 'warning' ? 'bg-saffron-tint text-saffron-text' : 'bg-stone text-ink-2';
  const IconC = tone === 'warning' ? AlertIcon : InfoIcon;
  return (
    <div
      data-testid={testId}
      className={`flex items-start gap-2.5 rounded-2xl px-4 py-3 text-sm leading-snug framed:py-2 framed:text-xs ${styles}`}
    >
      <IconC size={20} className="mt-0.5 shrink-0" />
      <div className="min-w-0 flex-1 break-words">
        {children}
        {action && (
          <button
            type="button"
            onClick={action.onClick}
            className="mt-1 flex min-h-touch min-w-touch items-center font-semibold text-green underline underline-offset-2"
          >
            {action.label}
          </button>
        )}
      </div>
    </div>
  );
}
