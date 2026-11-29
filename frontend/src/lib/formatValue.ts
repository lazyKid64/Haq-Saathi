import { formatIndianNumber, type Params } from '../i18n/format';
import { ENUM_CHOICES, type FieldValue, type Profile, type ProfileField } from '../services/types';

type T = (key: string, params?: Params) => string;

/** Human, localized display of one profile value (for read-back, cards and the PDF). */
export function formatValue(
  field: ProfileField,
  value: FieldValue,
  t: T,
  profile?: Partial<Profile>,
): string {
  if (value === null || value === undefined || value === '') return t('value.unknown');
  if (typeof value === 'boolean') return value ? t('value.yes') : t('value.no');

  const choice = ENUM_CHOICES[field]?.find((c) => c.value === value);
  if (choice) return t(choice.key);

  switch (field) {
    case 'age':
      return t('value.years', { n: Number(value) });
    case 'annual_income':
      return t('value.rupees', { n: formatIndianNumber(Number(value)) });
    case 'land_value': {
      const unit = profile?.land_unit;
      const unitLabel = unit ? formatValue('land_unit', unit, t) : '';
      return `${value}${unitLabel ? ` ${unitLabel}` : ''}`;
    }
    case 'land_acres':
      return t('value.approx_acres', { n: Number(value) });
    default:
      return String(value);
  }
}

/** The read-back sentence for a field ("Your name is X. Is that right?"). */
export function readbackSentence(
  field: ProfileField,
  value: FieldValue,
  t: T,
  opts: { unsure?: boolean; heard?: string; profile?: Partial<Profile> } = {},
): string {
  const display = formatValue(field, value, t, opts.profile);
  if (opts.unsure) return t('readback.unsure', { heard: opts.heard || display });
  if (field === 'name') return t('readback.name', { value: display });
  if (field === 'age') return t('readback.age', { value: display });
  return t('readback.generic', { field: t(`field.${field}`), value: display });
}
