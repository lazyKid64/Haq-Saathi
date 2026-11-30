import { lazy, Suspense, useEffect } from 'react';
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
  XIcon,
} from '../components/icons';
import { CountUp, LivingBars, Reveal, SpeakRotator } from '../components/landing/Motion';
import { PeopleRow } from '../components/landing/People';
import { TryIt } from '../components/landing/TryIt';
import { LANGUAGES } from '../i18n/languages';

// The phone demo pulls in many app components: load it after the hero text.
const PhoneDemo = lazy(() =>
  import('../components/landing/PhoneDemo').then((m) => ({ default: m.PhoneDemo })),
);

/** Same footprint as the phone, so nothing jumps when the demo arrives. */
function PhoneSkeleton() {
  return (
    <div className="flex justify-center" aria-hidden="true">
      <div className="h-[584px] w-[292px] -rotate-3 rounded-[44px] bg-[#0f0f0f]/90 p-3">
        <div className="h-full w-full rounded-[34px] bg-cream" />
      </div>
    </div>
  );
}

const REPO = 'https://github.com/lazyKid64/Haq-Saathi';
/** YouTube demo — set when the video is published. */
const DEMO_URL = 'https://youtu.be/5sGNAeSFT1M';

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

const H2 = 'mt-2 text-[clamp(1.9rem,4.5vw,2.75rem)] font-extrabold leading-tight';

/**
 * Soft see-through white over the living background. (No backdrop-blur here: blurring
 * behind a moving card is re-done every frame — too costly on low-end phones.)
 */
const GLASS = 'border border-white/70 bg-white/80';
/** Cards drift gently; a soft shadow sells the float. Still with reduced motion. */
const FLOAT =
  'shadow-[0_18px_40px_-18px_rgba(20,60,35,0.35)] transition-shadow duration-300 hover:shadow-[0_26px_50px_-16px_rgba(20,60,35,0.45)] motion-safe:animate-floaty';
/** Desynchronise siblings so the cards don't bob in lockstep. */
const STAGGER =
  '[&>*:nth-child(2)]:[animation-delay:-1.5s] [&>*:nth-child(3)]:[animation-delay:-3s] [&>*:nth-child(4)]:[animation-delay:-4.5s] [&>*:nth-child(5)]:[animation-delay:-2.2s]';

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
    <div className="overflow-x-clip text-ink" data-testid="landing">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:inline-flex focus:min-h-touch focus:items-center focus:rounded-full focus:bg-white focus:px-4"
      >
        Skip to content
      </a>

      {/* 1. Nav — the logo's sound wave moves like a voice */}
      <header className="sticky top-0 z-30 border-b border-white/60 bg-cream/70 backdrop-blur-md">
        <Container className="flex min-h-[68px] items-center gap-4">
          <Link
            to="/"
            className="flex min-h-touch items-center gap-2.5"
            aria-label="Haq Saathi home"
          >
            <LivingBars height={28} barWidth={5} gap={3} />
            <span lang="hi" className="text-xl font-extrabold text-green">
              हक़ साथी
            </span>
          </Link>
          <nav aria-label="Sections" className="ms-auto hidden items-center gap-1 md:flex">
            {[
              ['#how', 'How it works'],
              ['#why', 'Why'],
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
        <section className="relative overflow-hidden pb-20 pt-10 md:pb-24 md:pt-16">
          {/* Soft glows, clipped to the hero so they never widen the page. */}
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
            <div className="absolute -right-40 -top-40 h-[640px] w-[640px] rounded-full bg-[radial-gradient(closest-side,rgba(245,158,11,0.16),transparent)]" />
            <div className="absolute -bottom-56 -left-40 h-[600px] w-[600px] rounded-full bg-[radial-gradient(closest-side,rgba(22,101,52,0.12),transparent)]" />
          </div>
          <Container className="relative grid items-center gap-14 lg:grid-cols-[1.1fr_0.9fr]">
            <div>
              <span
                lang="hi"
                className="inline-flex items-center gap-2 rounded-full bg-saffron-tint px-4 py-1.5 text-sm font-bold text-saffron-text"
              >
                <span className="h-2 w-2 rounded-full bg-[#16a34a] motion-safe:animate-ping" />
                हर भाषा, हर आवाज़, हर हक़ · <span lang="en">14 languages</span>
              </span>
              <h1 className="mt-5 text-[clamp(2.5rem,7.5vw,4.3rem)] font-extrabold leading-[1.08] text-ink">
                <span className="sr-only" lang="hi">
                  बोलिए।{' '}
                </span>
                <SpeakRotator />
                <span lang="hi" className="block text-green">
                  अपना हक़ पाइए।
                </span>
              </h1>
              <p className="mt-5 max-w-xl text-lg leading-relaxed text-ink-2">
                Speak in your own language. Haq Saathi finds the government schemes you qualify for,
                fills the form with you, and reads every detail back — no middleman, no fee.
              </p>
              {/* Always side by side; labels shorten on small phones so both fit. */}
              <div className="mt-7 flex flex-nowrap gap-2 sm:gap-3">
                <Link
                  to="/app"
                  data-testid="hero-start"
                  className="inline-flex min-h-[56px] min-w-0 flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-full bg-green px-4 text-base font-extrabold text-white shadow-halo hover:bg-green-dark sm:min-h-[60px] sm:flex-none sm:gap-2.5 sm:px-7 sm:text-lg"
                >
                  <MicIcon size={22} className="shrink-0" />
                  <span>
                    <span className="hidden sm:inline">Shuru karein ·&nbsp;</span>Start
                  </span>
                </Link>
                <a
                  href={DEMO_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-testid="demo-link"
                  className="inline-flex min-h-[56px] min-w-0 flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-full border-2 border-ink/80 bg-white px-4 text-base font-bold text-ink hover:bg-stone sm:min-h-[60px] sm:flex-none sm:gap-2.5 sm:px-7 sm:text-lg"
                >
                  <PlayIcon size={20} className="shrink-0" />
                  <span className="sm:hidden">Demo</span>
                  <span className="hidden sm:inline">Watch the demo</span>
                </a>
              </div>
              <TryIt />
              <p className="mt-5 text-sm text-muted">
                No login · Works on any Android phone with Chrome · We don’t save your information
              </p>
            </div>
            <div className="pt-4 lg:pt-0">
              <Suspense fallback={<PhoneSkeleton />}>
                <PhoneDemo />
              </Suspense>
              <p className="mt-8 text-center text-sm text-muted">
                Speak · Questions · Schemes · Read-back · PDF
              </p>
            </div>
          </Container>
        </section>

        {/* 3. Why it matters — before / after */}
        <section id="why" className="scroll-mt-20 py-16 md:py-20" aria-labelledby="problem-h">
          <Container>
            <Reveal>
              <Eyebrow>Why it matters</Eyebrow>
              <h2 id="problem-h" className={`${H2} max-w-3xl`}>
                The benefits exist. The forms keep people out.
              </h2>
              <div className={`mt-10 grid gap-5 md:grid-cols-2 ${STAGGER}`}>
                <div className={`rounded-card-lg p-6 md:p-8 ${GLASS} ${FLOAT}`}>
                  <h3 className="flex items-center gap-3 text-xl font-extrabold">
                    <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#FEE2E2] text-danger">
                      <XIcon size={22} strokeWidth={2.6} />
                    </span>
                    Today, at the cyber café
                  </h3>
                  <dl className="mt-4 divide-y divide-dashed divide-border">
                    {[
                      ['Fee to upload a ₹20 form', '₹100–150'],
                      ['Form language', 'Often English'],
                      ['Who checks your details?', 'No one'],
                      ['A wrong name or number', 'Rejected'],
                    ].map(([k, v]) => (
                      <div key={k} className="flex items-baseline justify-between gap-4 py-3">
                        <dt className="text-ink-2">{k}</dt>
                        <dd className="text-end text-lg font-extrabold">{v}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
                <div className={`rounded-card-lg bg-green p-6 text-white md:p-8 ${FLOAT}`}>
                  <h3 className="flex items-center gap-3 text-xl font-extrabold">
                    <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white/15">
                      <CheckIcon size={22} strokeWidth={2.6} />
                    </span>
                    With Haq Saathi
                  </h3>
                  <dl className="mt-4 divide-y divide-dashed divide-white/25">
                    {[
                      ['Cost', '₹0'],
                      ['Language', 'Yours — 14 of them'],
                      ['Who checks your details?', 'You, out loud'],
                      ['Every field', 'Read back to you'],
                    ].map(([k, v]) => (
                      <div key={k} className="flex items-baseline justify-between gap-4 py-3">
                        <dt className="text-green-soft">{k}</dt>
                        <dd className="text-end text-lg font-extrabold">{v}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              </div>
              <div className={`mt-5 grid gap-5 md:grid-cols-3 ${STAGGER}`}>
                <div className={`rounded-card-lg p-6 ${GLASS} ${FLOAT}`}>
                  <p className="text-4xl font-extrabold text-green">
                    <CountUp to={800} suffix="+" />
                  </p>
                  <p className="mt-2 text-base leading-relaxed text-ink-2">
                    central welfare schemes every year
                  </p>
                </div>
                <div className={`rounded-card-lg p-6 ${GLASS} ${FLOAT}`}>
                  <p className="text-4xl font-extrabold text-green">
                    <CountUp to={150} prefix="₹100–" />
                  </p>
                  <p className="mt-2 text-base leading-relaxed text-ink-2">
                    charged by cyber cafés to upload a form the government priced at ₹20
                  </p>
                </div>
                <div className={`rounded-card-lg p-6 ${GLASS} ${FLOAT}`}>
                  <p className="text-4xl font-extrabold text-green">
                    1 in <CountUp to={2} />
                  </p>
                  <p className="mt-2 text-base leading-relaxed text-ink-2">
                    offline rural households say they don’t know how to use the internet
                  </p>
                </div>
              </div>
              <p className="mt-6 text-sm text-muted">
                Sources: CEGA (UC Berkeley); Star of Mysore; CEDA, Ashoka University (CMS-T 2025).
              </p>
            </Reveal>
          </Container>
        </section>

        {/* 4. How it works */}
        <section id="how" className="scroll-mt-20 py-16 md:py-20" aria-labelledby="how-h">
          <Container>
            <Reveal>
              <Eyebrow>How it works</Eyebrow>
              <h2 id="how-h" className={H2}>
                Three steps. Just your voice.
              </h2>
              <ol className={`mt-10 grid gap-5 md:grid-cols-3 ${STAGGER}`}>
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
                  <li key={s.n} className={`rounded-card-lg p-6 ${GLASS} ${FLOAT}`}>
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
            </Reveal>
          </Container>
        </section>

        {/* 5. Languages — a wave lights up each one in turn */}
        <section
          id="languages"
          className="relative scroll-mt-20 overflow-hidden bg-green py-16 text-white md:py-20"
          aria-labelledby="lang-h"
        >
          {/* India, official boundary (Survey of India) — DataMeet, CC-0. Always shown whole,
              never cropped. Decorative only. */}
          <img
            src="/india-map.svg"
            alt=""
            aria-hidden="true"
            width={1000}
            height={1120}
            data-testid="india-map"
            className="pointer-events-none absolute left-1/2 top-4 h-[calc(100%-2rem)] w-auto max-w-[94%] -translate-x-1/2 select-none object-contain"
          />
          <Container className="relative text-center">
            <Reveal>
              <h2 id="lang-h" lang="hi" className={`${H2} mt-0`}>
                भारत बोल रहा है — 14 भाषाओं में
              </h2>
              <p className="mt-2 text-green-soft">India is speaking — in 14 languages.</p>
              <ul className="mx-auto mt-8 flex max-w-4xl flex-wrap justify-center gap-3">
                {LANGUAGES.map((l, i) => (
                  <li
                    key={l.code}
                    lang={l.code === 'hinglish' ? 'hi-Latn' : l.code}
                    dir={l.dir}
                    className="rounded-full border border-white/30 bg-white/10 px-5 py-2 text-lg font-bold motion-safe:animate-lit"
                    style={{ animationDelay: `${i * 0.5}s` }}
                  >
                    {l.native}
                  </li>
                ))}
              </ul>
            </Reveal>
          </Container>
        </section>

        {/* 6. What it covers */}
        <section id="schemes" className="scroll-mt-20 py-16 md:py-20" aria-labelledby="schemes-h">
          <Container>
            <Reveal>
              <Eyebrow>What it covers</Eyebrow>
              <h2 id="schemes-h" className={H2}>
                Four schemes today. 800+ is a data problem, not a code problem.
              </h2>
              <div className={`mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-5 ${STAGGER}`}>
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
                  <article key={c.name} className={`rounded-card-lg p-5 ${GLASS} ${FLOAT}`}>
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
              <ul className={`mt-10 grid gap-4 md:grid-cols-3 ${STAGGER}`}>
                {[
                  'No login, nothing saved',
                  'Every field confirmed by you',
                  'Final decision rests with the government office',
                ].map((tp) => (
                  <li
                    key={tp}
                    className={`flex items-center gap-3 rounded-2xl border border-white/70 bg-green-tint/90 px-5 py-4 font-semibold text-green-dark ${FLOAT}`}
                  >
                    <CheckIcon size={22} strokeWidth={2.6} className="shrink-0" />
                    {tp}
                  </li>
                ))}
              </ul>
            </Reveal>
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
