/**
 * 13 original line-art people from across India for the landing footer.
 * Drawn from simple shapes (no copied artwork): cream outlines, varied skin
 * tones, clothing in green / saffron / cream, each with a greeting bubble.
 */
const CREAM = '#F3E9D2';
const GREEN = '#166534';
const SAFFRON = '#F59E0B';
const DARK = '#2B2420';
const WHITE_HAIR = '#E7E5E4';

type Hair =
  'short' | 'long' | 'bun' | 'braids' | 'pallu' | 'turban' | 'pheta' | 'topi' | 'scarf' | 'bald';

interface PersonSpec {
  skin: string;
  cloth: string;
  hair: Hair;
  hairColor?: string;
  accent?: string;
  glasses?: boolean;
  beard?: string;
  mustache?: string;
  bindi?: boolean;
  headphones?: boolean;
  shawl?: string;
  greeting: string;
  lang: string;
  dir?: 'rtl';
  label: string;
}

const PEOPLE: PersonSpec[] = [
  {
    label: 'Young man with headphones',
    skin: '#C68A5B',
    cloth: GREEN,
    hair: 'short',
    hairColor: DARK,
    headphones: true,
    greeting: 'Hello',
    lang: 'en',
  },
  {
    label: 'Grandmother in a saree with glasses',
    skin: '#B97A4F',
    cloth: SAFFRON,
    hair: 'pallu',
    accent: SAFFRON,
    glasses: true,
    hairColor: WHITE_HAIR,
    greeting: 'নমস্কার',
    lang: 'bn',
  },
  {
    label: 'Elderly man with glasses and a scarf',
    skin: '#8D5A3B',
    cloth: CREAM,
    hair: 'bald',
    hairColor: WHITE_HAIR,
    glasses: true,
    shawl: GREEN,
    greeting: 'வணக்கம்',
    lang: 'ta',
  },
  {
    label: 'Sikh man with turban and beard',
    skin: '#D49A6A',
    cloth: CREAM,
    hair: 'turban',
    accent: SAFFRON,
    beard: DARK,
    greeting: 'ਸਤ ਸ੍ਰੀ ਅਕਾਲ',
    lang: 'pa',
  },
  {
    label: 'Woman with a bindi and saree pallu',
    skin: '#A86B45',
    cloth: GREEN,
    hair: 'pallu',
    accent: GREEN,
    hairColor: DARK,
    bindi: true,
    greeting: 'नमस्कार',
    lang: 'mr',
  },
  {
    label: 'Farmer with a pheta and mustache',
    skin: '#9C6440',
    cloth: CREAM,
    hair: 'pheta',
    accent: SAFFRON,
    mustache: DARK,
    greeting: 'नमस्ते',
    lang: 'hi',
  },
  {
    label: 'Young woman',
    skin: '#C98E63',
    cloth: SAFFRON,
    hair: 'long',
    hairColor: DARK,
    greeting: 'నమస్కారం',
    lang: 'te',
  },
  {
    label: 'Schoolgirl with braids',
    skin: '#B7774C',
    cloth: GREEN,
    hair: 'braids',
    hairColor: DARK,
    greeting: 'નમસ્તે',
    lang: 'gu',
  },
  {
    label: 'Man with a mustache',
    skin: '#7E4E32',
    cloth: SAFFRON,
    hair: 'short',
    hairColor: DARK,
    mustache: DARK,
    greeting: 'ನಮಸ್ಕಾರ',
    lang: 'kn',
  },
  {
    label: 'Woman with her hair in a bun',
    skin: '#94603E',
    cloth: CREAM,
    hair: 'bun',
    hairColor: DARK,
    bindi: true,
    greeting: 'നമസ്കാരം',
    lang: 'ml',
  },
  {
    label: 'Farmer with a pheta',
    skin: '#86553A',
    cloth: GREEN,
    hair: 'pheta',
    accent: CREAM,
    greeting: 'ନମସ୍କାର',
    lang: 'or',
  },
  {
    label: 'Elderly man with a topi and white beard',
    skin: '#C08356',
    cloth: CREAM,
    hair: 'topi',
    accent: CREAM,
    beard: WHITE_HAIR,
    greeting: 'آداب',
    lang: 'ur',
    dir: 'rtl',
  },
  {
    label: 'Woman with a scarf',
    skin: '#A9714A',
    cloth: SAFFRON,
    hair: 'scarf',
    accent: GREEN,
    greeting: 'নমস্কাৰ',
    lang: 'as',
  },
];

function HairShape({ p }: { p: PersonSpec }) {
  const c = p.hairColor ?? DARK;
  const s = { stroke: CREAM, strokeWidth: 2, strokeLinejoin: 'round' as const };
  switch (p.hair) {
    case 'short':
      return (
        <path
          d="M38 60 C38 38 50 32 60 32 C72 32 83 38 82 60 C78 50 70 46 60 46 C50 46 42 50 38 60 Z"
          fill={c}
          {...s}
        />
      );
    case 'long':
      return (
        <path
          d="M36 62 C34 38 48 30 60 30 C74 30 86 38 84 62 L86 96 L76 96 L78 62 C74 50 66 46 60 46 C52 46 44 50 42 62 L44 96 L34 96 Z"
          fill={c}
          {...s}
        />
      );
    case 'bun':
      return (
        <>
          <circle cx="60" cy="28" r="9" fill={c} {...s} />
          <path
            d="M38 60 C38 40 50 34 60 34 C70 34 82 40 82 60 C78 50 70 46 60 46 C50 46 42 50 38 60 Z"
            fill={c}
            {...s}
          />
        </>
      );
    case 'braids':
      return (
        <>
          <path
            d="M38 60 C38 38 50 32 60 32 C72 32 83 38 82 60 C78 50 70 46 60 46 C50 46 42 50 38 60 Z"
            fill={c}
            {...s}
          />
          <path d="M39 62 L36 92 M81 62 L84 92" stroke={c} strokeWidth={6} strokeLinecap="round" />
          <path
            d="M39 62 L36 92 M81 62 L84 92"
            stroke={CREAM}
            strokeWidth={1.2}
            strokeDasharray="3 4"
          />
          <circle cx="36" cy="94" r="3" fill={SAFFRON} />
          <circle cx="84" cy="94" r="3" fill={SAFFRON} />
        </>
      );
    case 'pallu':
      return (
        <>
          <path
            d="M40 58 C40 44 50 40 60 40 C70 40 80 44 80 58 C76 50 68 48 60 48 C52 48 44 50 40 58 Z"
            fill={c}
          />
          <path
            d="M32 100 C30 70 36 34 60 30 C84 34 90 70 88 100 L80 100 C82 74 78 52 60 50 C42 52 38 74 40 100 Z"
            fill={p.accent}
            {...s}
          />
        </>
      );
    case 'turban':
      return (
        <>
          <path
            d="M34 54 C32 30 48 22 60 22 C72 22 88 30 86 54 C80 46 70 44 60 44 C50 44 40 46 34 54 Z"
            fill={p.accent}
            {...s}
          />
          <path
            d="M40 40 C50 34 70 34 80 40 M38 47 C50 40 70 40 82 47"
            stroke={CREAM}
            strokeWidth={1.5}
            fill="none"
          />
        </>
      );
    case 'pheta':
      return (
        <>
          <path
            d="M36 56 C34 34 48 26 60 26 C74 26 86 34 84 56 C78 48 70 46 60 46 C50 46 42 48 36 56 Z"
            fill={p.accent}
            {...s}
          />
          <path
            d="M42 36 C52 42 68 42 78 36"
            stroke={p.accent === CREAM ? SAFFRON : CREAM}
            strokeWidth={2}
            fill="none"
          />
          <path d="M84 50 C92 58 94 72 90 86 L84 84 C86 72 84 62 80 56 Z" fill={p.accent} {...s} />
        </>
      );
    case 'topi':
      return <path d="M40 46 C40 34 50 30 60 30 C70 30 80 34 80 46 Z" fill={p.accent} {...s} />;
    case 'scarf':
      return (
        <path
          d="M34 98 C30 66 36 30 60 28 C84 30 90 66 86 98 L78 98 C82 72 78 50 60 48 C42 50 38 72 42 98 Z"
          fill={p.accent}
          {...s}
        />
      );
    case 'bald':
      return (
        <path
          d="M40 56 C38 50 40 46 44 44 M80 56 C82 50 80 46 76 44"
          stroke={c}
          strokeWidth={4}
          strokeLinecap="round"
          fill="none"
        />
      );
  }
}

function Person({ p, idx }: { p: PersonSpec; idx: number }) {
  const s = {
    stroke: CREAM,
    strokeWidth: 2,
    strokeLinejoin: 'round' as const,
    strokeLinecap: 'round' as const,
  };
  const id = `p${idx}`;
  return (
    <figure
      className="flex w-[104px] shrink-0 flex-col items-center gap-1 sm:w-[112px] lg:w-[80px] motion-safe:animate-bob"
      style={{ animationDelay: `${(idx % 5) * 0.45}s` }}
    >
      <span
        lang={p.lang}
        dir={p.dir}
        className="relative max-w-full truncate rounded-xl bg-footer-cream px-2.5 py-1 text-[13px] font-semibold leading-tight text-footer lg:px-1.5 lg:text-[12px] after:absolute after:-bottom-1.5 after:left-1/2 after:h-3 after:w-3 after:-translate-x-1/2 after:rotate-45 after:bg-footer-cream after:content-['']"
      >
        {p.greeting}
      </span>
      <svg
        viewBox="0 0 120 150"
        width="100%"
        role="img"
        aria-labelledby={`${id}-t`}
        className="mt-1"
      >
        <title id={`${id}-t`}>{p.label}</title>
        {/* Body */}
        <path d="M16 150 C16 116 36 102 60 102 C84 102 104 116 104 150 Z" fill={p.cloth} {...s} />
        {p.shawl && (
          <path
            d="M30 116 C44 128 76 128 90 116 L96 130 C76 142 44 142 24 130 Z"
            fill={p.shawl}
            {...s}
          />
        )}
        {/* Neck + head */}
        <path d="M52 84 L52 100 C56 104 64 104 68 100 L68 84" fill={p.skin} {...s} />
        <ellipse cx="60" cy="64" rx="22" ry="25" fill={p.skin} {...s} />
        {/* Ears */}
        <path d="M38 64 C34 62 34 70 38 70 M82 64 C86 62 86 70 82 70" fill={p.skin} {...s} />
        <HairShape p={p} />
        {/* Face */}
        <circle cx="52" cy="64" r="1.8" fill={DARK} />
        <circle cx="68" cy="64" r="1.8" fill={DARK} />
        {p.glasses && (
          <g fill="none" stroke={CREAM} strokeWidth={1.6}>
            <circle cx="52" cy="64" r="5.5" />
            <circle cx="68" cy="64" r="5.5" />
            <path d="M57.5 64 L62.5 64" />
          </g>
        )}
        {p.bindi && <circle cx="60" cy="55" r="1.8" fill="#B91C1C" />}
        {p.beard && (
          <path
            d="M40 70 C42 92 52 98 60 98 C68 98 78 92 80 70 C74 80 68 82 60 82 C52 82 46 80 40 70 Z"
            fill={p.beard}
            {...s}
          />
        )}
        {p.mustache && (
          <path
            d="M50 76 C54 72 58 74 60 75 C62 74 66 72 70 76 C66 78 62 77 60 76 C58 77 54 78 50 76 Z"
            fill={p.mustache}
          />
        )}
        {!p.beard && (
          <path
            d="M53 79 C57 83 63 83 67 79"
            fill="none"
            stroke={DARK}
            strokeWidth={1.6}
            strokeLinecap="round"
          />
        )}
        {p.headphones && (
          <g {...s}>
            <path
              d="M36 62 C34 34 48 26 60 26 C72 26 86 34 84 62"
              fill="none"
              stroke={SAFFRON}
              strokeWidth={4}
            />
            <rect x="30" y="58" width="9" height="16" rx="4" fill={SAFFRON} />
            <rect x="81" y="58" width="9" height="16" rx="4" fill={SAFFRON} />
          </g>
        )}
      </svg>
    </figure>
  );
}

/** Single row (wraps on mobile) of 13 people saying hello in different languages. */
export function PeopleRow() {
  return (
    <div
      className="flex flex-wrap justify-center gap-x-3 gap-y-6 lg:flex-nowrap lg:gap-x-2"
      data-testid="people"
    >
      {PEOPLE.map((p, i) => (
        <Person key={p.label} p={p} idx={i} />
      ))}
    </div>
  );
}
