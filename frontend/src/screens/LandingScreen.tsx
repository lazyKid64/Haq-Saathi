import { Link } from 'react-router-dom';

// Placeholder — the full landing page (§11) is built in Phase 6.
export default function LandingScreen() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-[1200px] flex-col items-center justify-center gap-6 px-5 text-center">
      <img
        src="/logo.svg"
        alt="हक़ साथी · Haq Saathi"
        width={268}
        height={300}
        className="h-auto w-56"
      />
      <h1 className="text-4xl font-extrabold leading-tight text-ink">
        बोलिए। <br />
        अपना हक़ पाइए।
      </h1>
      <Link
        to="/app"
        className="inline-flex min-h-[56px] items-center justify-center rounded-full bg-green px-8 text-lg font-semibold text-white shadow-soft hover:bg-green-dark"
      >
        शुरू करें · Start
      </Link>
    </main>
  );
}
