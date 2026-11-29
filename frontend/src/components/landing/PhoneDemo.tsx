import { useEffect, useRef, useState } from 'react';
import { useInView, usePrefersReducedMotion } from '../../hooks/useMotion';
import { useI18n } from '../../i18n/context';
import { I18nProvider } from '../../i18n/I18nProvider';
import { LANGUAGES } from '../../i18n/languages';
import { AppHeader } from '../AppHeader';
import { ChatBubble } from '../ChatBubble';
import { DocumentList } from '../DocumentList';
import { CheckIcon, DownloadIcon } from '../icons';
import { MicButton } from '../MicButton';
import { ProgressBar } from '../ProgressBar';
import { PromptCard } from '../PromptCard';
import { QuestionCard } from '../QuestionCard';
import { ReadBackCard } from '../ReadBackCard';
import { ResultBanner } from '../ResultBanner';
import { SchemeCard } from '../SchemeCard';
import { TranscriptCard } from '../TranscriptCard';
import { YesNoButtons } from '../YesNoButtons';

type Scene = 'language' | 'speak' | 'question' | 'results' | 'readback' | 'done';

const SAID = 'मैं सुनीता हूँ, विधवा हूँ, उम्र 45 साल, दो बीघा ज़मीन है, बीपीएल कार्ड है, गैस कनेक्शन नहीं है';
const SCHEMES = [
  { id: 'pm_kisan', icon: 'sprout' },
  { id: 'nsap_widow', icon: 'person' },
  { id: 'pmuy', icon: 'flame' },
  { id: 'pmay_g', icon: 'house' },
];

/** Logical width the real components are laid out at, before scaling into the phone. */
const APP_W = 375;
const SCREEN_W = 268;
const SCALE = SCREEN_W / APP_W;

interface DemoState {
  scene: Scene;
  typed: number;
  chips: number;
  schemes: number;
  tapped: null | 'hi' | 'no';
}

const FINAL: DemoState = {
  scene: 'results',
  typed: SAID.length,
  chips: 6,
  schemes: 4,
  tapped: null,
};

/** Scripted, looping walkthrough of the real flow (Hindi, the Sunita demo). */
function useDemoScript(active: boolean, reduced: boolean): DemoState {
  const [s, setS] = useState<DemoState>(
    reduced ? FINAL : { ...FINAL, scene: 'language', typed: 0, chips: 0, schemes: 0 },
  );

  useEffect(() => {
    if (reduced) {
      setS(FINAL);
      return;
    }
    if (!active) return;
    let cancelled = false;
    const timers: number[] = [];
    const sleep = (ms: number) =>
      new Promise<void>((r) => {
        timers.push(window.setTimeout(r, ms));
      });
    const set = (p: Partial<DemoState>) => !cancelled && setS((x) => ({ ...x, ...p }));

    (async () => {
      while (!cancelled) {
        set({ scene: 'language', typed: 0, chips: 0, schemes: 0, tapped: null });
        await sleep(1300);
        set({ tapped: 'hi' });
        await sleep(700);
        set({ scene: 'speak', tapped: null });
        await sleep(500);
        for (let i = 1; i <= SAID.length && !cancelled; i += 2) {
          set({ typed: i });
          await sleep(36);
        }
        set({ typed: SAID.length });
        for (let c = 1; c <= 6 && !cancelled; c++) {
          set({ chips: c });
          await sleep(260);
        }
        await sleep(900);
        set({ scene: 'question' });
        await sleep(1400);
        set({ tapped: 'no' });
        await sleep(700);
        set({ scene: 'results', tapped: null });
        for (let c = 1; c <= 4 && !cancelled; c++) {
          await sleep(280);
          set({ schemes: c });
        }
        await sleep(2300);
        set({ scene: 'readback' });
        await sleep(2700);
        set({ scene: 'done' });
        await sleep(2900);
      }
    })();

    return () => {
      cancelled = true;
      timers.forEach((t) => window.clearTimeout(t));
    };
  }, [active, reduced]);

  return s;
}

function Chips({ count }: { count: number }) {
  const { t } = useI18n();
  const chips = [
    `${t('field.name')}: सुनीता`,
    t('value.years', { n: 45 }),
    t('marital.widow'),
    `2 ${t('unit.bigha')}`,
    t('field.has_bpl_card'),
    `${t('field.has_lpg_connection')}: ${t('value.no')}`,
  ];
  return (
    <div className="mt-3 flex flex-wrap gap-2">
      {chips.map((c, i) => (
        <span
          key={c}
          className={`rounded-full bg-green-soft px-3 py-1 text-sm font-bold text-green-dark transition-all duration-300 ${
            i < count ? 'scale-100 opacity-100' : 'scale-75 opacity-0'
          }`}
        >
          {c}
        </span>
      ))}
    </div>
  );
}

function Ripple({ className }: { className: string }) {
  return (
    <span
      className={`pointer-events-none absolute h-12 w-12 rounded-full bg-saffron/60 motion-safe:animate-ripple ${className}`}
    />
  );
}

const noop = () => undefined;

/** The demo screens — real app components, Hindi locale. */
function Screens({ s }: { s: DemoState }) {
  const { t } = useI18n();
  const fade = (on: boolean) =>
    `absolute inset-0 transition-all duration-500 ${on ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-3 opacity-0'}`;

  return (
    <div className="relative bg-cream" style={{ width: APP_W, height: 760 }}>
      {/* Language picker */}
      <div className={fade(s.scene === 'language')}>
        <AppHeader />
        <div className="px-4 pt-5">
          <p className="text-[26px] font-extrabold leading-tight text-ink">{t('lang.title')}</p>
          <div className="relative mt-4 grid grid-cols-2 gap-3">
            {LANGUAGES.slice(0, 10).map((l) => (
              <div
                key={l.code}
                lang={l.code === 'hinglish' ? 'hi-Latn' : l.code}
                dir={l.dir}
                className={`flex min-h-[60px] flex-col justify-center rounded-2xl border-[2.5px] px-4 py-2 shadow-soft ${
                  l.code === 'hi' && s.tapped === 'hi'
                    ? 'border-green bg-green-tint'
                    : 'border-transparent bg-white'
                }`}
              >
                <span className="text-xl font-bold leading-tight">{l.native}</span>
                <span className="text-xs text-muted">{l.english}</span>
              </div>
            ))}
            {s.tapped === 'hi' && <Ripple className="left-[22%] top-[3%]" />}
          </div>
        </div>
      </div>

      {/* Speak */}
      <div className={fade(s.scene === 'speak')}>
        <AppHeader />
        <ProgressBar current={1} />
        <div className="flex flex-col gap-4 px-4">
          <PromptCard title={t('speak.title')} speakText="" />
          <div className="flex justify-center">
            <MicButton state="listening" onClick={noop} />
          </div>
          <div>
            <TranscriptCard label={t('speak.transcript_label')} text={SAID.slice(0, s.typed)} />
            <Chips count={s.chips} />
          </div>
        </div>
      </div>

      {/* Follow-up question */}
      <div className={fade(s.scene === 'question')}>
        <AppHeader />
        <ProgressBar current={2} />
        <div className="relative flex flex-col gap-5 px-4">
          <QuestionCard
            icon="rupee"
            counter={t('common.question_of', { current: 1, total: 4 })}
            question={t('followup.is_income_tax_payer')}
            hint={t('followup.hint')}
          />
          <div className="relative">
            <YesNoButtons onYes={noop} onNo={noop} />
            {s.tapped === 'no' && <Ripple className="right-[22%] top-[35%]" />}
          </div>
        </div>
      </div>

      {/* Results */}
      <div className={fade(s.scene === 'results')}>
        <AppHeader />
        <ProgressBar current={3} />
        <div className="flex flex-col gap-3 px-4">
          <ResultBanner
            count={4}
            title={t('results.banner_title')}
            sub={t('results.banner_sub', { name: 'सुनीता' })}
          />
          {SCHEMES.map((sc, i) => (
            <div
              key={sc.id}
              className={`transition-all duration-500 ${i < s.schemes ? 'translate-x-0 opacity-100' : 'translate-x-8 opacity-0'}`}
            >
              <SchemeCard
                icon={sc.icon}
                name={t(`scheme.${sc.id}.name`)}
                benefit={t(`scheme.${sc.id}.benefit`)}
                applyLabel={t('results.apply')}
                onApply={noop}
              />
            </div>
          ))}
        </div>
      </div>

      {/* Read-back */}
      <div className={fade(s.scene === 'readback')}>
        <AppHeader
          variant="green"
          title={t('readback.title', { scheme: t('scheme.nsap_widow.name') })}
          subtitle={t('readback.subtitle')}
        />
        <div className="flex flex-col gap-3 px-4 py-4">
          <ChatBubble from="app">{t('readback.name', { value: 'सुनीता' })}</ChatBubble>
          <ChatBubble from="user">{t('common.yes')}</ChatBubble>
          <ReadBackCard
            unsure
            label={t('readback.unsure_label', { field: t('field.age') })}
            sentence={t('readback.unsure', { heard: 'पैंतालीस' })}
            onYes={noop}
            onNo={noop}
          />
        </div>
      </div>

      {/* Done */}
      <div className={fade(s.scene === 'done')}>
        <AppHeader />
        <ProgressBar current={5} />
        <div className="flex flex-col gap-4 px-4">
          <section className="flex flex-col items-center rounded-card-lg bg-white px-5 py-5 text-center shadow-soft">
            <span className="flex h-16 w-16 items-center justify-center rounded-full bg-green text-white">
              <CheckIcon size={40} strokeWidth={3} />
            </span>
            <p className="mt-3 text-2xl font-extrabold">{t('done.title')}</p>
            <p className="text-ink-2">
              {t('done.subtitle', { scheme: t('scheme.nsap_widow.name'), n: 9 })}
            </p>
          </section>
          <DocumentList
            title={t('done.docs_title')}
            items={['doc.aadhaar', 'doc.bpl_card', 'doc.death_certificate'].map((k) => t(k))}
          />
          <div className="inline-flex min-h-[60px] items-center justify-center gap-3 rounded-full bg-green px-6 text-lg font-extrabold text-white">
            <DownloadIcon size={26} />
            {t('done.download')}
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Hero phone that plays the real app flow on a loop (~18 s). Decorative: hidden from
 * screen readers and not focusable; pauses offscreen; still with reduced motion.
 */
export function PhoneDemo() {
  const ref = useRef<HTMLDivElement>(null);
  const visible = useInView(ref, { threshold: 0.2 });
  const reduced = usePrefersReducedMotion();
  const s = useDemoScript(visible, reduced);

  return (
    <div
      ref={ref}
      className="relative flex justify-center"
      data-testid="phone-demo"
      data-scene={s.scene}
    >
      {/* Big living bars behind the phone */}
      <div
        aria-hidden="true"
        className="absolute inset-0 flex items-center justify-center gap-5 opacity-[0.14]"
      >
        {[0.45, 0.65, 0.9, 1, 0.9, 0.65, 0.45].map((h, i) => (
          <span
            key={i}
            className="block w-8 rounded-full motion-safe:animate-eq"
            style={{
              height: `${h * 360}px`,
              background: i < 3 ? '#F59E0B' : i === 3 ? '#A8A29E' : '#166534',
              animationDelay: `${i * 0.15}s`,
              animationDuration: '1.8s',
            }}
          />
        ))}
      </div>

      <div
        aria-hidden="true"
        {...{ inert: '' }}
        className="relative rounded-[44px] bg-[#0f0f0f] p-3 shadow-[0_40px_90px_rgba(20,40,25,0.35)] motion-safe:animate-float"
        style={{ width: SCREEN_W + 24, transform: 'rotate(-3deg)' }}
      >
        <div
          className="relative overflow-hidden rounded-[34px] bg-cream"
          style={{ width: SCREEN_W, height: 560 }}
        >
          <div className="absolute left-1/2 top-2 z-10 h-5 w-20 -translate-x-1/2 rounded-full bg-[#0f0f0f]" />
          <div
            className="pt-5"
            style={{ transform: `scale(${SCALE})`, transformOrigin: 'top left' }}
          >
            <I18nProvider initialLang="hi">
              <Screens s={s} />
            </I18nProvider>
          </div>
        </div>
      </div>
    </div>
  );
}
