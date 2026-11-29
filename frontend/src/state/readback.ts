import type { Confidence, FieldValue, Profile, ProfileField, Terms } from '../services/types';

/** Confidence below this must be confirmed with the "I heard '…', is that right?" template. */
export const UNSURE_THRESHOLD = 0.8;
/** After this many re-recordings still marked wrong, offer a text box. */
export const MAX_VOICE_CORRECTIONS = 2;

export type FieldStatus =
  /** Value missing — ask the question. */
  | 'asking'
  /** Read back and wait for yes/no. */
  | 'confirming'
  /** User said "no" — re-record just this field by voice. */
  | 'rerecord'
  /** Corrected twice and still wrong — show a text input. */
  | 'editing'
  | 'confirmed';

export interface ReadbackField {
  key: ProfileField;
  value: FieldValue;
  confidence: number;
  /** The user's own words, for "Maine suna '…'". */
  heard?: string;
  status: FieldStatus;
  /** Number of "no" answers so far. */
  noCount: number;
}

export function buildReadback(
  formFields: ProfileField[],
  profile: Profile,
  confidence: Confidence,
  terms: Terms,
): ReadbackField[] {
  return formFields.map((key) => {
    const value = profile[key];
    const has = value !== null && value !== undefined && value !== '';
    return {
      key,
      value: has ? value : null,
      // Fields answered by tapping Yes/No carry confidence 1.
      confidence: has ? (confidence[key] ?? 1) : 0,
      heard: terms[key],
      status: has ? 'confirming' : 'asking',
      noCount: 0,
    };
  });
}

/** Must this field be read back with the highlighted "not sure" template? */
export function isUnsure(f: ReadbackField): boolean {
  return f.confidence < UNSURE_THRESHOLD;
}

export function onYes(f: ReadbackField): ReadbackField {
  return { ...f, status: 'confirmed' };
}

/** "No": re-record by voice (up to 2 corrections), then fall back to typing. */
export function onNo(f: ReadbackField): ReadbackField {
  const noCount = f.noCount + 1;
  return { ...f, noCount, status: noCount > MAX_VOICE_CORRECTIONS ? 'editing' : 'rerecord' };
}

/** A new value (spoken, tapped or typed) always goes back to read-back. */
export function onNewValue(
  f: ReadbackField,
  value: FieldValue,
  confidence: number,
  heard?: string,
): ReadbackField {
  return { ...f, value, confidence, heard, status: 'confirming' };
}

export function currentIndex(fields: ReadbackField[]): number {
  return fields.findIndex((f) => f.status !== 'confirmed');
}

export function confirmedCount(fields: ReadbackField[]): number {
  return fields.filter((f) => f.status === 'confirmed').length;
}
