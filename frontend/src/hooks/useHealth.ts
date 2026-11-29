import { useEffect, useState } from 'react';
import { getHealth, type HealthResponse } from '../services/api';

/** Fetches /api/health once. Never throws; returns null until loaded or on failure. */
export function useHealth(): HealthResponse | null {
  const [health, setHealth] = useState<HealthResponse | null>(null);

  useEffect(() => {
    const ctrl = new AbortController();
    getHealth(ctrl.signal)
      .then(setHealth)
      .catch(() => {
        /* offline or aborted — the UI simply hides the badge */
      });
    return () => ctrl.abort();
  }, []);

  return health;
}
