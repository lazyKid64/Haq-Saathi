import { useEffect, useRef, type ReactNode } from 'react';

/** Same query as `framed:` in tailwind.config.ts and the .phone-* rules in index.css. */
export const FRAMED_QUERY = '(min-width: 768px) and (min-height: 620px)';
/** Never shrink text below this (16px → ~11.5px). Past it, the screen scrolls. */
const MIN_SCALE = 0.72;

/**
 * On laptops/desktops the app is shown inside a portrait phone, so it looks and
 * feels the way it does for the people it's built for. On real phones (and on
 * short or narrow windows) every wrapper is `display: contents` — the app is
 * simply full-screen. All styling lives in index.css (.phone-*), so there is no
 * layout jump while JavaScript loads.
 *
 * Each step is laid out to fit the phone screen (`framed:` styles). If one is
 * still a little taller (small laptop window, long language), it is scaled down
 * to fit instead of scrolling. Chat-style steps fit by design: their
 * conversation scrolls inside its own area.
 *
 * Inside the frame the screen has `transform`, which makes `position: fixed`
 * toasts stay inside the phone instead of floating over the page.
 */
export function PhoneFrame({ children }: { children: ReactNode }) {
  const fitRef = useFitToScreen();
  return (
    <div className="phone-stage" data-testid="phone-stage">
      <div className="phone-device" data-testid="phone-device">
        <div className="phone-screen">
          <div className="phone-statusbar" aria-hidden="true">
            <span className="phone-camera" />
          </div>
          <div className="phone-scroll" data-testid="phone-scroll">
            <div className="phone-fit" ref={fitRef} data-testid="phone-fit">
              {children}
            </div>
          </div>
          <span className="phone-home" aria-hidden="true" />
        </div>
        <span className="phone-btn phone-btn-power" aria-hidden="true" />
        <span className="phone-btn phone-btn-vol" aria-hidden="true" />
      </div>
    </div>
  );
}

/** Scales the content (CSS zoom, so layout shrinks too) until it fits the screen. */
function useFitToScreen() {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    const box = el?.parentElement;
    if (!el || !box || typeof ResizeObserver === 'undefined') return;
    const mq = window.matchMedia(FRAMED_QUERY);
    let raf = 0;
    let busy = false;

    const reset = () => {
      el.style.removeProperty('zoom');
      el.style.removeProperty('--app-h');
      el.dataset.scale = '1';
    };
    const setScale = (s: number, avail: number) => {
      el.style.setProperty('zoom', String(s));
      // Full-height screens keep filling the (zoomed) phone screen exactly.
      el.style.setProperty('--app-h', `${avail / s}px`);
      el.dataset.scale = s.toFixed(3);
    };

    const fit = () => {
      raf = 0;
      busy = true;
      reset();
      if (mq.matches) {
        const avail = box.clientHeight;
        const natural = el.getBoundingClientRect().height;
        if (avail > 0 && natural > avail + 1) {
          let s = Math.max(MIN_SCALE, avail / natural);
          setScale(s, avail);
          // Zooming changes line wrapping a little; correct once.
          const h = el.getBoundingClientRect().height;
          if (h > avail + 1 && s > MIN_SCALE) {
            s = Math.max(MIN_SCALE, (s * avail) / h);
            setScale(s, avail);
          }
        }
      }
      // Our own size changes must not trigger another pass.
      requestAnimationFrame(() => {
        busy = false;
      });
    };
    const schedule = () => {
      if (!busy && !raf) raf = requestAnimationFrame(fit);
    };

    const ro = new ResizeObserver(schedule);
    ro.observe(box);
    ro.observe(el);
    // Content changes that don't resize `el` itself (it may be held at --app-h).
    const mo = new MutationObserver(schedule);
    mo.observe(el, { childList: true, subtree: true, characterData: true });
    mq.addEventListener('change', schedule);
    schedule();
    return () => {
      ro.disconnect();
      mo.disconnect();
      mq.removeEventListener('change', schedule);
      if (raf) cancelAnimationFrame(raf);
      reset();
    };
  }, []);

  return ref;
}
