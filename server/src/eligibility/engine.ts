import type { Profile, ProfileField } from '../profile';
import type { Condition, Exclusion, RuleNode, Scheme } from './schemes';

/** Three-valued logic: a rule is true, false, or unknown (needs these fields). */
type Tri = { state: 'true' } | { state: 'false' } | { state: 'unknown'; missing: ProfileField[] };

const TRUE: Tri = { state: 'true' };
const FALSE: Tri = { state: 'false' };

function testCondition(c: Condition, profile: Profile): Tri {
  const v = profile[c.field];
  if (v === null || v === undefined) return { state: 'unknown', missing: [c.field] };
  const target = c.value;
  let ok: boolean;
  switch (c.op) {
    case 'eq':
      ok = v === target;
      break;
    case 'in':
      ok = Array.isArray(target) && target.includes(v as never);
      break;
    case 'gte':
      ok = typeof v === 'number' && v >= (target as number);
      break;
    case 'lte':
      ok = typeof v === 'number' && v <= (target as number);
      break;
    case 'gt':
      ok = typeof v === 'number' && v > (target as number);
      break;
    case 'lt':
      ok = typeof v === 'number' && v < (target as number);
      break;
    case 'between': {
      const [lo, hi] = target as [number, number];
      ok = typeof v === 'number' && v >= lo && v <= hi;
      break;
    }
  }
  return ok ? TRUE : FALSE;
}

function evalNode(node: RuleNode, profile: Profile): Tri {
  if ('all' in node) {
    const results = node.all.map((n) => evalNode(n, profile));
    if (results.some((r) => r.state === 'false')) return FALSE;
    const missing = unique(results.flatMap((r) => (r.state === 'unknown' ? r.missing : [])));
    return missing.length ? { state: 'unknown', missing } : TRUE;
  }
  if ('any' in node) {
    const results = node.any.map((n) => evalNode(n, profile));
    if (results.some((r) => r.state === 'true')) return TRUE;
    const missing = unique(results.flatMap((r) => (r.state === 'unknown' ? r.missing : [])));
    return missing.length ? { state: 'unknown', missing } : FALSE;
  }
  return testCondition(node, profile);
}

/** Which rule (by field) made the scheme ineligible — used for a reason key. */
function firstFailingField(node: RuleNode, profile: Profile): ProfileField | null {
  if ('all' in node) {
    for (const n of node.all) {
      if (evalNode(n, profile).state === 'false') return firstFailingField(n, profile);
    }
    return null;
  }
  if ('any' in node) {
    return node.any.length ? firstFailingField(node.any[0], profile) : null;
  }
  return testCondition(node, profile).state === 'false' ? node.field : null;
}

function unique<T>(xs: T[]): T[] {
  return Array.from(new Set(xs));
}

export interface IneligibleEntry {
  id: string;
  reason: string;
}
export interface UndecidedEntry {
  id: string;
  missingFields: ProfileField[];
}
export interface EligibilityResult {
  eligible: string[];
  ineligible: IneligibleEntry[];
  undecided: UndecidedEntry[];
  nextQuestion?: ProfileField;
}

/** Evaluates one scheme. */
export function evaluateScheme(
  scheme: Scheme,
  profile: Profile,
):
  | { status: 'eligible' }
  | { status: 'ineligible'; reason: string }
  | { status: 'undecided'; missingFields: ProfileField[] } {
  const base = evalNode(scheme.eligibility, profile);
  if (base.state === 'false') {
    const field = firstFailingField(scheme.eligibility, profile);
    return { status: 'ineligible', reason: `reason.not_met.${field ?? 'unknown'}` };
  }

  const missing: ProfileField[] = base.state === 'unknown' ? [...base.missing] : [];
  for (const ex of scheme.exclusions as Exclusion[]) {
    const r = testCondition(ex, profile);
    if (r.state === 'true') return { status: 'ineligible', reason: ex.reasonKey };
    if (r.state === 'unknown' && !ex.soft) missing.push(...r.missing);
  }

  if (missing.length) return { status: 'undecided', missingFields: unique(missing) };
  return { status: 'eligible' };
}

/**
 * Pure eligibility check across all schemes. `nextQuestion` is the missing field
 * that appears in the most undecided schemes (tie-break: scheme order, then the
 * field's order within that scheme).
 */
export function checkEligibility(profile: Profile, schemes: Scheme[]): EligibilityResult {
  const result: EligibilityResult = { eligible: [], ineligible: [], undecided: [] };
  for (const s of schemes) {
    const r = evaluateScheme(s, profile);
    if (r.status === 'eligible') result.eligible.push(s.id);
    else if (r.status === 'ineligible') result.ineligible.push({ id: s.id, reason: r.reason });
    else result.undecided.push({ id: s.id, missingFields: r.missingFields });
  }

  const counts = new Map<ProfileField, { count: number; order: number }>();
  let order = 0;
  for (const u of result.undecided) {
    for (const f of u.missingFields) {
      const prev = counts.get(f);
      if (prev) prev.count++;
      else counts.set(f, { count: 1, order: order++ });
    }
  }
  let best: { field: ProfileField; count: number; order: number } | null = null;
  for (const [field, { count, order: o }] of counts) {
    if (!best || count > best.count || (count === best.count && o < best.order)) {
      best = { field, count, order: o };
    }
  }
  if (best) result.nextQuestion = best.field;
  return result;
}
