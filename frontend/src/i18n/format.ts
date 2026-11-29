export type Messages = Record<string, string | Record<string, string>>;
export type Params = Record<string, string | number>;

/** Replaces {placeholders}; unknown placeholders are left visible (never silently dropped). */
export function interpolate(template: string, params?: Params): string {
  if (!params) return template;
  return template.replace(/\{([a-z_]+)\}/g, (m, key: string) =>
    key in params ? String(params[key]) : m,
  );
}

/** Indian digit grouping for rupees: 150000 → 1,50,000. */
export function formatIndianNumber(n: number): string {
  const [int, frac] = String(Math.round(n * 100) / 100).split('.');
  const last3 = int.slice(-3);
  const rest = int.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',');
  return (rest ? `${rest},${last3}` : last3) + (frac ? `.${frac}` : '');
}
