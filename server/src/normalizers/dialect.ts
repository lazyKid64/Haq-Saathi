import { loadData } from '../lib/data';
import { cleanText, phraseIndex } from './text';

export interface DialectMap {
  marital_status: Record<string, string[]>;
  gender: Record<string, string[]>;
  gender_from_marital: Record<string, string>;
  house_type: Record<string, string[]>;
  keywords: Record<string, string[]>;
  negation: string[];
  land_units: Record<string, string[]>;
}

export function dialect(): DialectMap {
  return loadData<DialectMap>('dialect-map.json');
}

export interface TermHit {
  /** Canonical value (e.g. "widow"). */
  value: string;
  /** The user's own words that matched. */
  term: string;
  /** Character index in the cleaned text. */
  index: number;
}

/**
 * Finds the first canonical value whose synonym appears in the text. Longer
 * synonyms are tried first so "kaccha ghar" beats "kaccha".
 */
export function matchCanonical(text: string, table: Record<string, string[]>): TermHit | null {
  const cleaned = cleanText(text);
  let best: TermHit | null = null;
  const entries = Object.entries(table).flatMap(([value, terms]) =>
    terms.map((term) => ({ value, term })),
  );
  entries.sort((a, b) => b.term.length - a.term.length);
  for (const { value, term } of entries) {
    const index = phraseIndex(cleaned, term);
    if (index >= 0 && (best === null || index < best.index)) {
      best = { value, term, index };
    }
  }
  return best;
}

/** All canonical values found (deduplicated by value), in order of appearance. */
export function matchAllCanonical(text: string, table: Record<string, string[]>): TermHit[] {
  const cleaned = cleanText(text);
  const hits = new Map<string, TermHit>();
  for (const [value, terms] of Object.entries(table)) {
    for (const term of [...terms].sort((a, b) => b.length - a.length)) {
      const index = phraseIndex(cleaned, term);
      if (index >= 0) {
        const prev = hits.get(value);
        if (!prev || index < prev.index) hits.set(value, { value, term, index });
        break;
      }
    }
  }
  return [...hits.values()].sort((a, b) => a.index - b.index);
}

/** Maps a single enum answer ("bewa", "kaccha ghar", "female") to its canonical value. */
export function normalizeEnum(
  field: 'gender' | 'marital_status' | 'house_type',
  text: string,
): string | null {
  const d = dialect();
  const cleaned = cleanText(text);
  // Exact canonical value typed/said directly.
  const direct = Object.keys(d[field]).find((k) => cleaned === k);
  if (direct) return direct;
  return matchCanonical(text, d[field])?.value ?? null;
}

/** Normalizes a spoken land unit to its canonical name; unknown units are kept as said. */
export function normalizeLandUnit(text: string): string | null {
  const hit = matchCanonical(text, dialect().land_units);
  if (hit) return hit.value;
  const cleaned = cleanText(text);
  return cleaned || null;
}
