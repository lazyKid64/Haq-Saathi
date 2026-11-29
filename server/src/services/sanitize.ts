import { normalizeEnum, normalizeLandUnit } from '../normalizers/dialect';
import { toAcres } from '../normalizers/land';
import { parseNumber } from '../normalizers/numbers';
import {
  ConflictSchema,
  emptyProfile,
  ENUM_VALUES,
  FIELD_KIND,
  PROFILE_FIELDS,
  ProfileSchema,
  type Conflict,
  type ExtractResult,
  type Profile,
  type ProfileField,
} from '../profile';

/** Coerces one raw value to the field's type; returns null if it can't. */
export function coerceField(field: ProfileField, raw: unknown): Profile[ProfileField] {
  if (raw === null || raw === undefined || raw === '') return null;
  const kind = FIELD_KIND[field];
  switch (kind) {
    case 'number': {
      const n =
        typeof raw === 'number'
          ? raw
          : typeof raw === 'string'
            ? parseNumber(raw, { strict: false })
            : null;
      if (n === null || !Number.isFinite(n) || n < 0) return null;
      // 45½ years old is 45 (completed years); counts are whole numbers.
      if (field === 'age') return Math.floor(n);
      return field === 'children_count' ? Math.round(n) : n;
    }
    case 'boolean':
      if (typeof raw === 'boolean') return raw;
      if (raw === 'true') return true;
      if (raw === 'false') return false;
      return null;
    case 'enum': {
      if (typeof raw !== 'string') return null;
      const allowed = ENUM_VALUES[field]!;
      const lower = raw.trim().toLowerCase();
      if (allowed.includes(lower)) return lower as never;
      return normalizeEnum(field as 'gender' | 'marital_status' | 'house_type', raw) as never;
    }
    case 'string': {
      if (typeof raw !== 'string' && typeof raw !== 'number') return null;
      const s = String(raw).trim();
      if (!s) return null;
      return field === 'land_unit' ? normalizeLandUnit(s) : s;
    }
  }
}

/**
 * Turns an untrusted object (LLM output) into a valid ExtractResult. Returns null
 * when the shape is unusable (caller retries / falls back).
 */
export function sanitizeExtract(raw: unknown): Omit<ExtractResult, 'source'> | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const rawProfile = obj.profile;
  if (!rawProfile || typeof rawProfile !== 'object') return null;

  const profile = emptyProfile();
  const confidence: ExtractResult['confidence'] = {};
  const originalTerms: ExtractResult['originalTerms'] = {};
  const rawConf = (obj.confidence ?? {}) as Record<string, unknown>;
  const rawTerms = (obj.originalTerms ?? {}) as Record<string, unknown>;

  for (const f of PROFILE_FIELDS) {
    if (f === 'land_acres') continue; // always computed
    const v = coerceField(f, (rawProfile as Record<string, unknown>)[f]);
    if (v === null) continue;
    (profile as Record<string, unknown>)[f] = v;
    const c = Number(rawConf[f]);
    confidence[f] = Number.isFinite(c) ? Math.min(1, Math.max(0, c)) : 0.7;
    if (typeof rawTerms[f] === 'string' && rawTerms[f]) originalTerms[f] = rawTerms[f] as string;
  }

  const parsed = ProfileSchema.safeParse(profile);
  if (!parsed.success) {
    // Drop just the offending fields rather than everything.
    for (const issue of parsed.error.issues) {
      const f = issue.path[0] as ProfileField;
      (profile as Record<string, unknown>)[f] = null;
      delete confidence[f];
      delete originalTerms[f];
    }
  }

  const conflicts: Conflict[] = Array.isArray(obj.conflicts)
    ? obj.conflicts.flatMap((c) => {
        const r = ConflictSchema.safeParse(c);
        return r.success ? [r.data] : [];
      })
    : [];

  return { profile, confidence, originalTerms, conflicts };
}

/** Derived values computed in code (never by the LLM). */
export function finalizeProfile(r: Omit<ExtractResult, 'source'>): void {
  const p = r.profile;
  p.land_acres =
    p.land_value !== null && p.land_unit ? toAcres(p.land_value, p.land_unit, p.state) : null;
  if (p.land_acres === null) delete r.confidence.land_acres;
}

/**
 * Merges a new extraction into an existing profile. New non-null values win;
 * when they disagree with an existing value, a conflict is recorded.
 */
export function mergeIntoExisting(
  existing: Profile,
  next: Omit<ExtractResult, 'source'>,
): Omit<ExtractResult, 'source'> {
  const profile = { ...existing };
  const conflicts = [...next.conflicts];
  for (const f of PROFILE_FIELDS) {
    const v = next.profile[f];
    if (v === null) continue;
    const old = existing[f];
    if (old !== null && old !== v && f !== 'land_acres') {
      if (!conflicts.some((c) => c.field === f)) {
        conflicts.push({ field: f, values: [old as never, v as never] });
      }
    }
    (profile as Record<string, unknown>)[f] = v;
  }
  return { ...next, profile, conflicts };
}
