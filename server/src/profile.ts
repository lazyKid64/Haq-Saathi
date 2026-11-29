import { z } from 'zod';

/** Every profile field. All nullable: null = not mentioned. Never guess. */
export const PROFILE_FIELDS = [
  'name',
  'age',
  'gender',
  'state',
  'district',
  'village',
  'is_rural',
  'marital_status',
  'children_count',
  'occupation',
  'owns_farmland',
  'land_value',
  'land_unit',
  'land_acres',
  'annual_income',
  'has_bpl_card',
  'has_ration_card',
  'ration_card_type',
  'has_aadhaar',
  'has_bank_account',
  'has_lpg_connection',
  'house_type',
  'is_income_tax_payer',
  'is_govt_employee',
] as const;

export type ProfileField = (typeof PROFILE_FIELDS)[number];

export const GENDERS = ['female', 'male', 'other'] as const;
export const MARITAL_STATUSES = [
  'married',
  'widow',
  'widower',
  'single',
  'divorced',
  'separated',
] as const;
export const HOUSE_TYPES = ['kaccha', 'pucca', 'semi-pucca', 'none'] as const;

export type FieldKind = 'string' | 'number' | 'boolean' | 'enum';

export const FIELD_KIND: Record<ProfileField, FieldKind> = {
  name: 'string',
  age: 'number',
  gender: 'enum',
  state: 'string',
  district: 'string',
  village: 'string',
  is_rural: 'boolean',
  marital_status: 'enum',
  children_count: 'number',
  occupation: 'string',
  owns_farmland: 'boolean',
  land_value: 'number',
  land_unit: 'string',
  land_acres: 'number',
  annual_income: 'number',
  has_bpl_card: 'boolean',
  has_ration_card: 'boolean',
  ration_card_type: 'string',
  has_aadhaar: 'boolean',
  has_bank_account: 'boolean',
  has_lpg_connection: 'boolean',
  house_type: 'enum',
  is_income_tax_payer: 'boolean',
  is_govt_employee: 'boolean',
};

export const ENUM_VALUES: Partial<Record<ProfileField, readonly string[]>> = {
  gender: GENDERS,
  marital_status: MARITAL_STATUSES,
  house_type: HOUSE_TYPES,
};

const nStr = z.string().trim().min(1).nullable();
const nNum = z.number().finite().nonnegative().nullable();
const nBool = z.boolean().nullable();

export const ProfileSchema = z.object({
  name: nStr,
  age: z.number().int().min(0).max(130).nullable(),
  gender: z.enum(GENDERS).nullable(),
  state: nStr,
  district: nStr,
  village: nStr,
  is_rural: nBool,
  marital_status: z.enum(MARITAL_STATUSES).nullable(),
  children_count: z.number().int().min(0).max(30).nullable(),
  occupation: nStr,
  owns_farmland: nBool,
  land_value: nNum,
  land_unit: nStr,
  land_acres: nNum,
  annual_income: nNum,
  has_bpl_card: nBool,
  has_ration_card: nBool,
  ration_card_type: nStr,
  has_aadhaar: nBool,
  has_bank_account: nBool,
  has_lpg_connection: nBool,
  house_type: z.enum(HOUSE_TYPES).nullable(),
  is_income_tax_payer: nBool,
  is_govt_employee: nBool,
});

export type Profile = z.infer<typeof ProfileSchema>;

/** Lenient input schema: every field optional; missing → null. */
export const PartialProfileSchema = ProfileSchema.partial();

export function emptyProfile(): Profile {
  return Object.fromEntries(PROFILE_FIELDS.map((f) => [f, null])) as Profile;
}

export function completeProfile(p: Partial<Profile> | undefined | null): Profile {
  return { ...emptyProfile(), ...(p ?? {}) };
}

export const ConflictSchema = z.object({
  field: z.enum(PROFILE_FIELDS),
  values: z.array(z.union([z.string(), z.number(), z.boolean()])).min(2),
  /** The user's own words for each value, if available. */
  terms: z.array(z.string()).optional(),
});
export type Conflict = z.infer<typeof ConflictSchema>;

export interface ExtractResult {
  profile: Profile;
  confidence: Partial<Record<ProfileField, number>>;
  conflicts: Conflict[];
  originalTerms: Partial<Record<ProfileField, string>>;
  /** Which extractor produced this result. */
  source: 'llm' | 'rules';
}

/** Supported language codes (UI locale codes). */
export const LANGS = [
  'hi',
  'en',
  'hinglish',
  'bn',
  'mr',
  'te',
  'ta',
  'gu',
  'ur',
  'kn',
  'or',
  'ml',
  'pa',
  'as',
] as const;
export type Lang = (typeof LANGS)[number];
export const LangSchema = z.enum(LANGS);
