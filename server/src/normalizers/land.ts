import { loadData } from '../lib/data';
import { dialect } from './dialect';
import { findNumbers } from './numbers';
import { cleanText, phraseIndex } from './text';

interface LandUnits {
  fixed: Record<string, number>;
  bigha: { default: number; byState: Record<string, number> };
}

/**
 * Approximate acres for DISPLAY ONLY ("≈ 1.24 acre"). Never use for eligibility —
 * bigha differs by state and the table is unverified. Returns null for unknown units.
 */
export function toAcres(value: number, unit: string, state?: string | null): number | null {
  const t = loadData<LandUnits>('land-units.json');
  const u = unit.toLowerCase();
  let factor: number | undefined;
  if (u === 'bigha') {
    factor = (state && t.bigha.byState[state.trim().toLowerCase()]) || t.bigha.default;
  } else {
    factor = t.fixed[u];
  }
  if (factor === undefined) return null;
  return Math.round(value * factor * 100) / 100;
}

export interface Quantity {
  value: number;
  unit: string;
  /** The user's words, e.g. "do bigha". */
  term: string;
}

/** Finds "<number> <land unit>" (e.g. "do bigha", "2.5 acre", "साढ़े तीन बीघा"). */
export function parseLandQuantity(text: string): Quantity | null {
  const cleaned = cleanText(text);
  const tokens = cleaned.split(' ');
  const units = dialect().land_units;
  const numbers = findNumbers(cleaned, { strict: false });
  for (const n of numbers) {
    const next = tokens.slice(n.end, n.end + 2).join(' ');
    for (const [unit, terms] of Object.entries(units)) {
      if (terms.some((t) => phraseIndex(next, t) === 0)) {
        const unitWords = terms.find((t) => phraseIndex(next, t) === 0)!;
        const term = tokens
          .slice(n.start, n.end + cleanText(unitWords).split(' ').length)
          .join(' ');
        return { value: n.value, unit, term };
      }
    }
  }
  return null;
}
