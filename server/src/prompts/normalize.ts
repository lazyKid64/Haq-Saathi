import type { FieldKind, ProfileField } from '../profile';

export const NORMALIZE_SYSTEM = `You convert ONE spoken answer into a typed value for a form field.
The answer may be in any Indian language or English, any script, code-mixed, with dialect words and speech-recognition errors.
Rules:
- Never guess. If the answer does not clearly give a value, return {"value": null, "confidence": 0}.
- boolean fields: yes → true, no → false (e.g. haan/ji/हाँ/ஆம்/হ্যাঁ/అవును = yes; nahi/नहीं/இல்லை/না/లేదు = no).
- number fields: digits as a number. Hindi: saade X = X+0.5, sava X = X+0.25, paune X = X-0.25, dedh = 1.5, dhai = 2.5, lakh = 100000, crore = 10000000.
- enum fields: return exactly one of the allowed values.
- string fields: return the value as said (keep the script; do not translate names).
Output ONLY JSON: {"value": <typed value or null>, "confidence": <0..1>}`;

export function normalizeUserPrompt(
  field: ProfileField,
  kind: FieldKind,
  allowed: readonly string[] | undefined,
  transcript: string,
  lang: string,
): string {
  return [
    `Field: ${field}`,
    `Type: ${kind}${allowed ? ` (allowed: ${allowed.join(', ')})` : ''}`,
    `UI language code: ${lang}`,
    `Answer:\n"""\n${transcript}\n"""`,
  ].join('\n');
}
