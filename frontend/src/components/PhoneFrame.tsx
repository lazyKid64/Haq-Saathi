import type { ReactNode } from 'react';

/**
 * On laptops/desktops the app is shown inside a portrait phone, so it looks and
 * feels the way it does for the people it's built for. On real phones (and on
 * short or narrow windows) every wrapper is `display: contents` — the app is
 * simply full-screen. All styling lives in index.css (.phone-*), so there is no
 * layout jump while JavaScript loads.
 *
 * Inside the frame the screen has `transform`, which makes `position: fixed`
 * toasts stay inside the phone instead of floating over the page.
 */
export function PhoneFrame({ children }: { children: ReactNode }) {
  return (
    <div className="phone-stage" data-testid="phone-stage">
      <div className="phone-device" data-testid="phone-device">
        <div className="phone-screen">
          <div className="phone-statusbar" aria-hidden="true">
            <span className="phone-camera" />
          </div>
          <div className="phone-scroll" data-testid="phone-scroll">
            {children}
          </div>
          <span className="phone-home" aria-hidden="true" />
        </div>
        <span className="phone-btn phone-btn-power" aria-hidden="true" />
        <span className="phone-btn phone-btn-vol" aria-hidden="true" />
      </div>
    </div>
  );
}
