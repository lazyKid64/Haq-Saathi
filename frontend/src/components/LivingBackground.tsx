import { useEffect, useState } from 'react';
import Velaris from '@/components/ui/velaris';
import { usePrefersReducedMotion } from '@/hooks/useMotion';

/**
 * Page-wide living gradient in the Haq Saathi palette (cream, soft green, soft
 * saffron). One fixed canvas behind everything, so navigating landing → app keeps
 * the same WebGL context. Light, slow and cheap: drawn at ~45% resolution, ≤30 fps,
 * paused when hidden, still with reduced motion. The CSS gradient underneath is the
 * fallback when WebGL isn't available.
 */
const PALETTES = {
  // Landing: a little more colour.
  landing: { bg: '#FBF7EF', colors: ['#DCFCE7', '#FEF3C7', '#BBF7D0', '#FDE68A'], speed: 1.6 },
  // App: calmer, so cards and text stay the focus.
  app: { bg: '#FBF7EF', colors: ['#DCFCE7', '#FEF3C7', '#CDF7DC', '#FCE7B0'], speed: 1.2 },
} as const;

export function LivingBackground({ variant }: { variant: keyof typeof PALETTES }) {
  const reduced = usePrefersReducedMotion();
  const p = PALETTES[variant];
  // Start WebGL only after the page has loaded and the phone is idle, so it never
  // competes with first render. Until then the CSS gradient below is what you see.
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let idle = 0;
    let timer = 0;
    const go = () => {
      const ric = (
        window as Window & {
          requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number;
        }
      ).requestIdleCallback;
      if (ric) idle = ric(() => setReady(true), { timeout: 2500 });
      else timer = window.setTimeout(() => setReady(true), 600);
    };
    if (document.readyState === 'complete') go();
    else window.addEventListener('load', go, { once: true });
    return () => {
      window.removeEventListener('load', go);
      const cic = (window as Window & { cancelIdleCallback?: (id: number) => void })
        .cancelIdleCallback;
      if (idle && cic) cic(idle);
      window.clearTimeout(timer);
    };
  }, []);
  return (
    <div
      aria-hidden="true"
      data-testid="living-bg"
      data-variant={variant}
      className="pointer-events-none fixed inset-0 -z-10 bg-[radial-gradient(60%_50%_at_80%_10%,#FEF3C7_0%,transparent_70%),radial-gradient(60%_50%_at_10%_90%,#DCFCE7_0%,transparent_70%)]"
    >
      {ready && (
        <Velaris
          height="100%"
          bg={p.bg}
          colors={[...p.colors]}
          speed={p.speed}
          grain={0}
          vignette={0}
          renderScale={0.45}
          maxFps={30}
          paused={reduced}
        />
      )}
    </div>
  );
}
