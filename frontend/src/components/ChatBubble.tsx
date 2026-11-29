import type { ReactNode } from 'react';

/** App bubble (start side, white) or user bubble (end side, green-soft). RTL-aware. */
export function ChatBubble({ from, children }: { from: 'app' | 'user'; children: ReactNode }) {
  const app = from === 'app';
  return (
    <div className={`flex w-full ${app ? 'justify-start' : 'justify-end'}`}>
      <div
        data-testid={app ? 'bubble-app' : 'bubble-user'}
        className={`max-w-[85%] break-words px-4 py-3 text-base leading-snug shadow-soft ${
          app
            ? 'rounded-2xl rounded-ss-md bg-white text-ink'
            : 'rounded-2xl rounded-se-md bg-green-soft text-ink'
        }`}
      >
        {children}
      </div>
    </div>
  );
}
