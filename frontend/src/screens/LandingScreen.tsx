import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckIcon,
  DocumentIcon,
  FlameIcon,
  HouseIcon,
  MegaphoneIcon,
  MicIcon,
  PersonIcon,
  PlayIcon,
  SproutIcon,
} from '../components/icons';
import { PeopleRow } from '../components/landing/People';
import { LANGUAGES } from '../i18n/languages';

const REPO = 'https://github.com/lazyKid64/Haq-Saathi';
/** YouTube demo — set when the video is published. */
const DEMO_URL = '#';

function Container({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`mx-auto w-full max-w-[1200px] px-5 sm:px-8 ${className}`}>{children}</div>
  );
}

function Eyebrow({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-sm font-bold uppercase tracking-[0.16em] text-saffron-text">{children}</p>
  );
}

/** Public landing page (English + Hindi). The app itself lives at /app. */
export default function LandingScreen() {
  // <html lang=en dir=ltr> on this page is set by I18nProvider (route-aware).
  useEffect(() => {
    document.title = 'Haq Saathi · हक़ साथी — speak, and claim your rights';
    return () => {
      document.title = 'हक़ साथी · Haq Saathi';
    };
  }, []);

  return (
    <div className="bg-cream text-ink" data-testid="landing">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:inline-flex focus:min-h-touch focus:items-center focus:rounded-full focus:bg-white focus:px-4"
      >
        Skip to content
      </a>

      {/* 1. Nav */}
      <header className="sticky top-0 z-30 border-b border-border/70 bg-cream/90 backdrop-blur">
        <Container className="flex min-h-[68px] items-center gap-4">
          <Link to="/" className="flex min-h-touch items-center gap-2" aria-label="Haq Saathi home">
            <img src="/logo-mark.svg" alt="" width={268} height={176} className="h-9 w-auto" />
            <span lang="hi" className="text-xl font-extrabold text-green">
              हक़ साथी
            </span>
          </Link>
          <nav aria-label="Sections" className="ms-auto hidden items-center gap-1 md:flex">
            {[
              ['#how', 'How it works'],
              ['#languages', 'Languages'],
              ['#schemes', 'Schemes'],
            ].map(([href, label]) => (
              <a
                key={href}
                href={href}
                className="inline-flex min-h-touch items-center rounded-full px-4 font-semibold text-ink-2 hover:bg-white"
              >
                {label}
              </a>
            ))}
          </nav>
          <Link
            to="/app"
            lang="hi"
            className="ms-auto inline-flex min-h-touch items-center rounded-full bg-green px-5 font-bold text-white shadow-soft hover:bg-green-dark md:ms-0"
            data-testid="nav-start"
          >
            शुरू करें
          </Link>
        </Container>
      </header>

      <main id="main">
        {/* 2. Hero */}
        <section className="overflow-hidden py-12 md:py-20">
          <Container className="grid items-center gap-12 md:grid-cols-[1.15fr_1fr]">
            <div>
              <span
                lang="hi"
                className="inline-flex rounded-full bg-saffron-tint px-4 py-1.5 text-sm font-bold text-saffron-text"
              >
                हर भाषा, हर आवाज़, हर हक़
              </span>
              <h1
                lang="hi"
                className="mt-5 text-[clamp(2.6rem,8vw,4rem)] font-extrabold leading-[1.08] text-ink"
              >
                बोलिए।
                <br />
                <span className="text-green">अपना हक़ पाइए।</span>
              </h1>
              <p className="mt-5 max-w-xl text-lg leading-relaxed text-ink-2">
                Speak in your own language. Haq Saathi finds the government schemes you qualify for,
                fills the form with you, and reads every detail back — no middleman, no fee.
              </p>
              <div className="mt-7 flex flex-wrap gap-3">
                <Link
                  to="/app"
                  data-testid="hero-start"
                  className="inline-flex min-h-[60px] items-center gap-2.5 rounded-full bg-green px-7 text-lg font-extrabold text-white shadow-halo hover:bg-green-dark"
                >
                  <MicIcon size={24} />
                  Shuru karein · Start
                </Link>
                <a
                  href={DEMO_URL}
                  data-testid="demo-link"
                  className="inline-flex min-h-[60px] items-center gap-2.5 rounded-full border-2 border-ink/80 px-7 text-lg font-bold text-ink hover:bg-white"
                >
                  <PlayIcon size={20} />
                  Watch the demo
                </a>
              </div>
              <p className="mt-5 text-sm text-muted">
                No login · Works on any Android phone with Chrome · We don’t save your information
              </p>
            </div>
            <div className="flex justify-center">
              <div className="flex aspect-square w-[min(80vw,420px)] items-center justify-center rounded-full bg-white shadow-[0_30px_80px_rgba(22,101,52,0.18)]">
                <img
                  src="/logo.svg"
                  alt="Haq Saathi logo: a sound wave of seven bars, each topped with the letter ‘ha’ in a different Indian script"
                  width={268}
                  height={300}
                  className="h-auto w-[62%]"
                />
              </div>
            </div>
          </Container>
        </section>

        {/* 3. The problem */}
        <section className="bg-white py-16 md:py-20" aria-labelledby="problem-h">
          <Container>
            <Eyebrow>The problem</Eyebrow>
            <h2
              id="problem-h"
              className="mt-2 max-w-3xl text-[clamp(1.9rem,4.5vw,2.75rem)] font-extrabold leading-tight"
            >
              The benefits exist. The forms keep people out.
            </h2>
            <div className="mt-10 grid gap-5 md:grid-cols-3">
              {[
                ['800+', 'central welfare schemes every year'],
                [
                  '₹100–150',
                  'charged by cyber cafés to upload a form the government priced at ₹20',
                ],
                ['1 in 2', 'offline rural households say they don’t know how to use the internet'],
              ].map(([n, text]) => (
                <div key={n} className="rounded-card-lg border border-border bg-cream p-6">
                  <p className="text-4xl font-extrabold text-green">{n}</p>
                  <p className="mt-2 text-base leading-relaxed text-ink-2">{text}</p>
                </div>
              ))}
            </div>
            <p className="mt-6 text-sm text-muted">
              Sources: CEGA (UC Berkeley); Star of Mysore; CEDA, Ashoka University (CMS-T 2025).
            </p>
          </Container>
        </section>

        {/* 4. How it works */}
        <section id="how" className="scroll-mt-20 py-16 md:py-20" aria-labelledby="how-h">
          <Container>
            <Eyebrow>How it works</Eyebrow>
            <h2
              id="how-h"
              className="mt-2 text-[clamp(1.9rem,4.5vw,2.75rem)] font-extrabold leading-tight"
            >
              Three steps. Just your voice.
            </h2>
            <ol className="mt-10 grid gap-5 md:grid-cols-3">
              {[
                {
                  n: 1,
                  hi: 'बोलिए',
                  icon: <MicIcon size={30} />,
                  tile: 'bg-green text-white',
                  text: 'Tell us about your family, land and work — in your language, by voice or text.',
                },
                {
                  n: 2,
                  hi: 'योजना जानिए',
                  icon: <CheckIcon size={30} strokeWidth={2.6} />,
                  tile: 'bg-saffron text-ink',
                  text: 'See which schemes you qualify for. We ask only the questions that matter.',
                },
                {
                  n: 3,
                  hi: 'फ़ॉर्म पाइए',
                  icon: <DocumentIcon size={30} />,
                  tile: 'bg-ink text-white',
                  text: 'Every detail is read back for you to confirm. Download the filled details and the papers to carry.',
                },
              ].map((s) => (
                <li key={s.n} className="rounded-card-lg bg-white p-6 shadow-soft">
                  <span
                    className={`flex h-14 w-14 items-center justify-center rounded-2xl ${s.tile}`}
                  >
                    {s.icon}
                  </span>
                  <h3 className="mt-4 text-xl font-extrabold">
                    {s.n} · <span lang="hi">{s.hi}</span>
                  </h3>
                  <p className="mt-2 leading-relaxed text-ink-2">{s.text}</p>
                </li>
              ))}
            </ol>
          </Container>
        </section>

        {/* 5. Languages */}
        <section
          id="languages"
          className="scroll-mt-20 bg-green py-16 text-white md:py-20"
          aria-labelledby="lang-h"
        >
          <Container className="text-center">
            <h2
              id="lang-h"
              lang="hi"
              className="text-[clamp(1.9rem,4.5vw,2.75rem)] font-extrabold leading-tight"
            >
              भारत बोल रहा है — 14 भाषाओं में
            </h2>
            <p className="mt-2 text-green-soft">India is speaking — in 14 languages.</p>
            <ul className="mx-auto mt-8 flex max-w-4xl flex-wrap justify-center gap-3">
              {LANGUAGES.map((l) => (
                <li
                  key={l.code}
                  lang={l.code === 'hinglish' ? 'hi-Latn' : l.code}
                  dir={l.dir}
                  className="rounded-full border border-white/30 bg-white/10 px-5 py-2 text-lg font-bold"
                >
                  {l.native}
                </li>
              ))}
            </ul>
          </Container>
        </section>

        {/* 6. What it covers */}
        <section id="schemes" className="scroll-mt-20 py-16 md:py-20" aria-labelledby="schemes-h">
          <Container>
            <Eyebrow>What it covers</Eyebrow>
            <h2
              id="schemes-h"
              className="mt-2 text-[clamp(1.9rem,4.5vw,2.75rem)] font-extrabold leading-tight"
            >
              Four schemes today. 800+ is a data problem, not a code problem.
            </h2>
            <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-5">
              {[
                {
                  icon: <SproutIcon size={28} />,
                  name: 'PM-KISAN',
                  hi: 'पीएम-किसान',
                  text: '₹6,000 a year for farmer families',
                },
                {
                  icon: <PersonIcon size={28} />,
                  name: 'Widow Pension',
                  hi: 'विधवा पेंशन',
                  text: 'Monthly pension under NSAP (state top-ups vary)',
                },
                {
                  icon: <FlameIcon size={28} />,
                  name: 'Ujjwala Gas',
                  hi: 'उज्ज्वला गैस',
                  text: 'Deposit-free LPG connection for women',
                },
                {
                  icon: <HouseIcon size={28} />,
                  name: 'PMAY-Gramin',
                  hi: 'पीएम आवास',
                  text: 'Help to build a pucca house in villages',
                },
                {
                  icon: <MegaphoneIcon size={28} />,
                  name: 'Shikayat',
                  hi: 'शिकायत',
                  text: 'Speak a complaint; get a formal letter',
                },
              ].map((c) => (
                <article key={c.name} className="rounded-card-lg bg-white p-5 shadow-soft">
                  <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-green-tint text-green">
                    {c.icon}
                  </span>
                  <h3 className="mt-3 text-lg font-extrabold">{c.name}</h3>
                  <p lang="hi" className="text-sm font-semibold text-saffron-text">
                    {c.hi}
                  </p>
                  <p className="mt-2 text-sm leading-relaxed text-ink-2">{c.text}</p>
                </article>
              ))}
            </div>
            <ul className="mt-10 grid gap-4 md:grid-cols-3">
              {[
                'No login, nothing saved',
                'Every field confirmed by you',
                'Final decision rests with the government office',
              ].map((tp) => (
                <li
                  key={tp}
                  className="flex items-center gap-3 rounded-2xl bg-green-tint px-5 py-4 font-semibold text-green-dark"
                >
                  <CheckIcon size={22} strokeWidth={2.6} className="shrink-0" />
                  {tp}
                </li>
              ))}
            </ul>
          </Container>
        </section>
      </main>

      {/* 7. Footer */}
      <footer className="bg-footer py-14 text-footer-cream" aria-labelledby="footer-h">
        <Container className="text-center">
          <h2 id="footer-h" lang="hi" className="text-[clamp(1.6rem,4vw,2.25rem)] font-extrabold">
            हर भाषा, हर आवाज़, हर हक़
          </h2>
          <p className="mt-2 text-footer-secondary">Every voice, in every language — heard.</p>
          <div className="mt-10">
            <PeopleRow />
          </div>
          <div className="mt-12 flex flex-col items-center justify-between gap-4 border-t border-white/10 pt-6 text-sm text-footer-secondary md:flex-row">
            <p>Built for Scaler × Wispr Flow — India Runs on Voice</p>
            <div className="flex gap-2">
              <a
                href={REPO}
                className="inline-flex min-h-touch items-center rounded-full px-4 font-semibold text-footer-cream underline-offset-4 hover:underline"
                data-testid="github-link"
              >
                GitHub
              </a>
              <Link
                to="/app"
                className="inline-flex min-h-touch items-center rounded-full px-4 font-semibold text-footer-cream underline-offset-4 hover:underline"
              >
                Open the app
              </Link>
            </div>
          </div>
        </Container>
      </footer>
    </div>
  );
}
