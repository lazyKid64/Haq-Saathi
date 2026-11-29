import { useHealth } from '../hooks/useHealth';

// Placeholder — the language → speak → follow-up → results → read-back → done
// flow is built in Phases 3–4.
export default function AppFlowScreen() {
  const health = useHealth();

  return (
    <div className="mx-auto min-h-dvh max-w-[480px] bg-cream">
      <header className="flex items-center gap-3 border-b border-border bg-white px-4 py-3 shadow-soft">
        <img src="/logo-mark.svg" alt="" width={268} height={176} className="h-9 w-auto" />
        <span className="text-xl font-extrabold text-green">हक़ साथी</span>
        {health?.mock && (
          <span
            data-testid="demo-badge"
            className="ms-auto rounded-full bg-saffron-tint px-3 py-1 text-xs font-semibold text-saffron-text"
          >
            Demo mode
          </span>
        )}
      </header>
      <main className="px-5 py-8">
        <h1 className="text-2xl font-extrabold">अपनी भाषा चुनें</h1>
        <p className="mt-1 text-muted">Choose your language · tap or say its name</p>
      </main>
    </div>
  );
}
