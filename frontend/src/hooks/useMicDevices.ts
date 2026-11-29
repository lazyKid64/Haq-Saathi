import { useCallback, useEffect, useState } from 'react';

const KEY = 'hs.mic';

export interface MicDevice {
  deviceId: string;
  label: string;
}

/**
 * Lists the microphones the browser can see (laptop mic, earbuds, headset, phone
 * mic, USB mic…) and remembers the user's choice ('' = system default). Only the
 * device id is stored on this device — nothing personal.
 */
export function useMicDevices() {
  const [devices, setDevices] = useState<MicDevice[]>([]);
  const [selected, setSelectedState] = useState<string>(() => {
    try {
      return localStorage.getItem(KEY) ?? '';
    } catch {
      return '';
    }
  });

  const refresh = useCallback(async () => {
    if (!navigator.mediaDevices?.enumerateDevices) return;
    try {
      const all = await navigator.mediaDevices.enumerateDevices();
      const mics = all
        .filter(
          (d) =>
            d.kind === 'audioinput' &&
            d.deviceId &&
            d.deviceId !== 'default' &&
            d.deviceId !== 'communications',
        )
        .map((d, i) => ({ deviceId: d.deviceId, label: d.label || `Microphone ${i + 1}` }));
      setDevices(mics);
      // A remembered device that's gone (earbuds disconnected) → back to default.
      setSelectedState((cur) =>
        cur && !mics.some((m) => m.deviceId === cur) && mics.length ? '' : cur,
      );
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    void refresh();
    const md = navigator.mediaDevices;
    md?.addEventListener?.('devicechange', refresh);
    return () => md?.removeEventListener?.('devicechange', refresh);
  }, [refresh]);

  const setSelected = useCallback((id: string) => {
    setSelectedState(id);
    try {
      if (id) localStorage.setItem(KEY, id);
      else localStorage.removeItem(KEY);
    } catch {
      /* private mode */
    }
  }, []);

  return { devices, selected, setSelected, refresh };
}
