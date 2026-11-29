/** Mirrors server/src/profile.ts (the server validates everything). */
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
export type FieldValue = string | number | boolean | null;
export type Profile = Record<ProfileField, FieldValue>;
export type Confidence = Partial<Record<ProfileField, number>>;
export type Terms = Partial<Record<ProfileField, string>>;

export interface Conflict {
  field: ProfileField;
  values: Array<string | number | boolean>;
  terms?: string[];
}

export interface ExtractResult {
  profile: Profile;
  confidence: Confidence;
  conflicts: Conflict[];
  originalTerms: Terms;
  source: 'llm' | 'rules';
}

export interface EligibilityResult {
  eligible: string[];
  ineligible: Array<{ id: string; reason: string }>;
  undecided: Array<{ id: string; missingFields: ProfileField[] }>;
  nextQuestion?: ProfileField;
}

export interface NormalizeResult {
  value: FieldValue;
  confidence: number;
  intent?: 'yes' | 'no' | 'value' | 'unclear';
  related?: Partial<Profile>;
  source: 'llm' | 'rules';
}

export interface SchemeInfo {
  id: string;
  icon: string;
  nameKey: string;
  benefitKey: string;
  noteKeys: string[];
  formFields: ProfileField[];
  documents: string[];
  sources: string[];
  verified: boolean;
}

export type FieldKind = 'boolean' | 'enum' | 'number' | 'string';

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
  land_unit: 'enum',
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

/** Choices offered as buttons for enum fields (value → locale key). */
export const ENUM_CHOICES: Partial<Record<ProfileField, Array<{ value: string; key: string }>>> = {
  gender: [
    { value: 'female', key: 'gender.female' },
    { value: 'male', key: 'gender.male' },
    { value: 'other', key: 'gender.other' },
  ],
  marital_status: [
    { value: 'married', key: 'marital.married' },
    { value: 'widow', key: 'marital.widow' },
    { value: 'single', key: 'marital.single' },
    { value: 'widower', key: 'marital.widower' },
    { value: 'divorced', key: 'marital.divorced' },
    { value: 'separated', key: 'marital.separated' },
  ],
  house_type: [
    { value: 'kaccha', key: 'house.kaccha' },
    { value: 'pucca', key: 'house.pucca' },
    { value: 'semi-pucca', key: 'house.semi-pucca' },
    { value: 'none', key: 'house.none' },
  ],
  land_unit: [
    { value: 'bigha', key: 'unit.bigha' },
    { value: 'acre', key: 'unit.acre' },
    { value: 'hectare', key: 'unit.hectare' },
    { value: 'guntha', key: 'unit.guntha' },
    { value: 'kanal', key: 'unit.kanal' },
    { value: 'cent', key: 'unit.cent' },
  ],
};

export function emptyProfile(): Profile {
  return Object.fromEntries(PROFILE_FIELDS.map((f) => [f, null])) as Profile;
}
