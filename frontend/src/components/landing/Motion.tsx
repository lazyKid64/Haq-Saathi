import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useInView, usePrefersReducedMotion } from '../../hooks/useMotion';

const BAR_COLORS = ['#F59E0B', '#F59E0B', '#F59E0B', '#FFFFFF', '#166534', '#166534', '#166534'];
const BAR_HEIGHTS = [0.45, 0.65, 0.9, 1, 0.9, 0.65, 0.45];

/** The logo's 7-bar sound wave, moving like a voice (still with reduced motion). */
export function LivingBars({
  height,
  barWidth,
  gap,
  className = '',
}: {
  height: number;
  barWidth: number;
  gap: number;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={`inline-flex items-center ${className}`}
      style={{ height, gap }}
    >
      {BAR_COLORS.map((c, i) => (
        <span
          key={i}
          className="block origin-center rounded-full motion-safe:animate-eq"
          style={{
            width: barWidth,
            height: BAR_HEIGHTS[i] * height,
            background: c,
            boxShadow: c === '#FFFFFF' ? 'inset 0 0 0 2px #A8A29E' : undefined,
            animationDelay: `${i * 0.12}s`,
          }}
        />
      ))}
    </span>
  );
}

/** Fades content up the first time it scrolls into view. */
export function Reveal({ children, className = '' }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const seen = useInView(ref, { once: true, threshold: 0.1 });
  const reduced = usePrefersReducedMotion();
  const show = seen || reduced;
  return (
    <div
      ref={ref}
      className={`transition-[opacity,transform] duration-700 ease-out ${show ? 'translate-y-0 opacity-100' : 'translate-y-6 opacity-0'} ${className}`}
    >
      {children}
    </div>
  );
}

/** Counts up to `to` when scrolled into view. */
export function CountUp({
  to,
  prefix = '',
  suffix = '',
}: {
  to: number;
  prefix?: string;
  suffix?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const seen = useInView(ref, { once: true });
  const reduced = usePrefersReducedMotion();
  const [n, setN] = useState(reduced ? to : 0);
  useEffect(() => {
    if (!seen || reduced) {
      if (reduced) setN(to);
      return;
    }
    let raf = 0;
    const t0 = performance.now();
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / 1200);
      setN(Math.round(to * (1 - Math.pow(1 - k, 3))));
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [seen, reduced, to]);
  return (
    <span ref={ref} className="tabular-nums">
      {prefix}
      {n}
      {suffix}
    </span>
  );
}

/** "Speak" in every language, one after another (static first word with reduced motion). */
const SPEAK: Array<{ word: string; lang: string; name: string; dir?: 'rtl' }> = [
  { word: 'बोलिए।', lang: 'hi', name: 'Hindi' },
  { word: 'பேசுங்கள்.', lang: 'ta', name: 'Tamil' },
  { word: 'বলুন।', lang: 'bn', name: 'Bengali' },
  { word: 'ਬੋਲੋ।', lang: 'pa', name: 'Punjabi' },
  { word: 'બોલો.', lang: 'gu', name: 'Gujarati' },
  { word: 'మాట్లాడండి.', lang: 'te', name: 'Telugu' },
  { word: 'ಮಾತನಾಡಿ.', lang: 'kn', name: 'Kannada' },
  { word: 'സംസാരിക്കൂ.', lang: 'ml', name: 'Malayalam' },
  { word: 'କୁହନ୍ତୁ।', lang: 'or', name: 'Odia' },
  { word: 'बोला.', lang: 'mr', name: 'Marathi' },
  { word: 'بولیں۔', lang: 'ur', name: 'Urdu', dir: 'rtl' },
  { word: 'কওক।', lang: 'as', name: 'Assamese' },
  { word: 'Speak.', lang: 'en', name: 'English' },
];

export function SpeakRotator() {
  const reduced = usePrefersReducedMotion();
  const [i, setI] = useState(0);
  useEffect(() => {
    if (reduced) return;
    const id = window.setInterval(() => setI((x) => (x + 1) % SPEAK.length), 1900);
    return () => window.clearInterval(id);
  }, [reduced]);
  const w = SPEAK[i];
  return (
    <span
      aria-hidden="true"
      className="block min-h-[1.45em] pb-[0.1em]"
      data-testid="speak-rotator"
    >
      <span
        key={w.lang}
        lang={w.lang}
        dir={w.dir}
        className="inline-block leading-[1.25] motion-safe:animate-rise"
      >
        {w.word}
      </span>
      <span
        className="block text-sm font-semibold tracking-wide text-muted"
        data-testid="speak-lang"
      >
        {w.name}
      </span>
    </span>
  );
}
