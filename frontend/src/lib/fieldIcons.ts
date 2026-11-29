import type { IconName } from '../components/icons';

/** Icon for each follow-up question field. */
export const FIELD_ICON: Record<string, IconName> = {
  has_lpg_connection: 'flame',
  has_bpl_card: 'card',
  has_ration_card: 'card',
  has_aadhaar: 'card',
  has_bank_account: 'bank',
  house_type: 'house',
  is_rural: 'map',
  state: 'map',
  district: 'map',
  village: 'map',
  is_income_tax_payer: 'rupee',
  annual_income: 'rupee',
  is_govt_employee: 'briefcase',
  occupation: 'briefcase',
  owns_farmland: 'sprout',
  land_value: 'sprout',
  land_unit: 'sprout',
  children_count: 'users',
  marital_status: 'users',
};
