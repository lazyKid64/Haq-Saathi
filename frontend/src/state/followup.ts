import type { Conflict, EligibilityResult, ProfileField } from '../services/types';

export type Question =
  | { kind: 'conflict'; field: ProfileField; conflict: Conflict }
  | { kind: 'field'; field: ProfileField };

/**
 * Next follow-up: open conflicts first (one clarifying question), then the
 * missing field that appears in the most undecided schemes (scheme order breaks
 * ties) — skipping fields the user said they don't know.
 */
export function nextQuestion(
  elig: EligibilityResult | null,
  conflicts: Conflict[],
  skipped: Set<ProfileField>,
): Question | null {
  const c = conflicts[0];
  if (c) return { kind: 'conflict', field: c.field, conflict: c };
  if (!elig) return null;

  const counts = new Map<ProfileField, { n: number; order: number }>();
  let order = 0;
  for (const u of elig.undecided) {
    for (const f of u.missingFields) {
      if (skipped.has(f)) continue;
      const prev = counts.get(f);
      if (prev) prev.n++;
      else counts.set(f, { n: 1, order: order++ });
    }
  }
  let best: { f: ProfileField; n: number; order: number } | null = null;
  for (const [f, { n, order: o }] of counts) {
    if (!best || n > best.n || (n === best.n && o < best.order)) best = { f, n, order: o };
  }
  return best ? { kind: 'field', field: best.f } : null;
}

/** How many questions are probably left (for "Question i / N"). */
export function remainingQuestions(
  elig: EligibilityResult | null,
  conflicts: Conflict[],
  skipped: Set<ProfileField>,
): number {
  const fields = new Set<ProfileField>();
  for (const u of elig?.undecided ?? [])
    for (const f of u.missingFields) if (!skipped.has(f)) fields.add(f);
  return fields.size + conflicts.length;
}

/** Schemes still undecided only because the user skipped a question. */
export function skippedUndecided(
  elig: EligibilityResult | null,
  skipped: Set<ProfileField>,
): Array<{ id: string; field: ProfileField }> {
  return (elig?.undecided ?? [])
    .filter((u) => u.missingFields.length && u.missingFields.every((f) => skipped.has(f)))
    .map((u) => ({ id: u.id, field: u.missingFields[0] }));
}
