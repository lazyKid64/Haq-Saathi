import { describe, expect, it } from 'vitest';
import { formatValue, readbackSentence } from '../lib/formatValue';
import { detectYesNo } from '../lib/yesno';
import { emptyProfile, type EligibilityResult, type Profile } from '../services/types';
import { nextQuestion, remainingQuestions, skippedUndecided } from './followup';
import {
  buildReadback,
  confirmedCount,
  currentIndex,
  isUnsure,
  onNewValue,
  onNo,
  onYes,
} from './readback';

const hiT = (key: string, p?: Record<string, string | number>) => {
  const m: Record<string, string> = {
    'readback.name': 'आपका नाम {value} है। सही है?',
    'readback.age': 'आपकी उम्र {value} है। सही है?',
    'readback.generic': '{field}: {value}। सही है?',
    'readback.unsure': 'मैंने सुना “{heard}”, सही है?',
    'value.years': '{n} साल',
    'value.yes': 'हाँ',
    'value.no': 'नहीं',
    'value.unknown': 'पता नहीं',
    'value.rupees': '₹{n}',
    'field.has_bpl_card': 'बीपीएल कार्ड',
    'field.land_value': 'ज़मीन',
    'unit.bigha': 'बीघा',
    'marital.widow': 'विधवा',
  };
  return (m[key] ?? key).replace(/\{(\w+)\}/g, (_x, k) => String(p?.[k] ?? `{${k}}`));
};

const profile: Profile = {
  ...emptyProfile(),
  name: 'Sunita',
  age: 45,
  marital_status: 'widow',
  has_bpl_card: true,
  land_value: 2,
  land_unit: 'bigha',
};

describe('read-back logic', () => {
  const fields = buildReadback(
    ['name', 'age', 'state', 'has_bpl_card'],
    profile,
    { name: 0.95, age: 0.6 },
    { age: 'paintaalis' },
  );

  it('pre-fills known fields for confirmation and asks missing ones', () => {
    expect(fields.map((f) => f.status)).toEqual([
      'confirming',
      'confirming',
      'asking',
      'confirming',
    ]);
  });

  it('confidence < 0.8 forces the "I heard …" template', () => {
    expect(isUnsure(fields[0])).toBe(false);
    expect(isUnsure(fields[1])).toBe(true);
    expect(readbackSentence('age', 45, hiT, { unsure: true, heard: fields[1].heard })).toBe(
      'मैंने सुना “paintaalis”, सही है?',
    );
  });

  it('values set by tapping (no confidence given) are treated as certain', () => {
    expect(fields[3].confidence).toBe(1);
  });

  it('"no" re-records by voice twice, then offers a text box', () => {
    let f = fields[0];
    f = onNo(f);
    expect(f.status).toBe('rerecord');
    f = onNewValue(f, 'Sunita Devi', 0.75, 'sunita devi');
    expect(f.status).toBe('confirming');
    f = onNo(f);
    expect(f.status).toBe('rerecord');
    f = onNewValue(f, 'Sunita Devii', 0.7);
    f = onNo(f);
    expect(f.status).toBe('editing');
    expect(f.noCount).toBe(3);
  });

  it('a re-recorded value with low confidence is read back as "not sure"', () => {
    const f = onNewValue(onNo(fields[0]), 'Sunita Devi', 0.7, 'sunita devi');
    expect(isUnsure(f)).toBe(true);
  });

  it('tracks progress', () => {
    const done = [onYes(fields[0]), fields[1], fields[2], fields[3]];
    expect(currentIndex(done)).toBe(1);
    expect(confirmedCount(done)).toBe(1);
    expect(currentIndex(done.map(onYes))).toBe(-1);
  });
});

describe('formatting', () => {
  it('formats values per field', () => {
    expect(formatValue('age', 45, hiT)).toBe('45 साल');
    expect(formatValue('has_bpl_card', true, hiT)).toBe('हाँ');
    expect(formatValue('marital_status', 'widow', hiT)).toBe('विधवा');
    expect(formatValue('land_value', 2, hiT, profile)).toBe('2 बीघा');
    expect(formatValue('annual_income', 150000, hiT)).toBe('₹1,50,000');
    expect(formatValue('state', null, hiT)).toBe('पता नहीं');
  });

  it('builds read-back sentences from templates (never from the LLM)', () => {
    expect(readbackSentence('name', 'Sunita', hiT)).toBe('आपका नाम Sunita है। सही है?');
    expect(readbackSentence('age', 45, hiT)).toBe('आपकी उम्र 45 साल है। सही है?');
    expect(readbackSentence('has_bpl_card', true, hiT)).toBe('बीपीएल कार्ड: हाँ। सही है?');
  });
});

describe('yes/no detection from locale words', () => {
  const yes = 'हाँ|हां|जी|जी हाँ|सही|haan|ha|ji|yes';
  const no = 'नहीं|नही|ना|गलत|nahi|na|no';
  it.each([
    ['हाँ', true],
    ['जी हाँ', true],
    ['haan ji', true],
    ['nahi', false],
    ['नहीं है', false],
    ['पता नहीं', null],
    ['sunita devi', null],
  ])('%s → %s', (text, expected) => {
    expect(detectYesNo(text, yes, no)).toBe(expected);
  });
});

describe('follow-up order', () => {
  const elig: EligibilityResult = {
    eligible: ['nsap_widow', 'pmuy'],
    ineligible: [],
    undecided: [
      { id: 'pm_kisan', missingFields: ['is_income_tax_payer', 'is_govt_employee'] },
      {
        id: 'pmay_g',
        missingFields: ['is_rural', 'house_type', 'is_income_tax_payer', 'is_govt_employee'],
      },
    ],
  };

  it('asks the field resolving the most schemes first', () => {
    expect(nextQuestion(elig, [], new Set())).toEqual({
      kind: 'field',
      field: 'is_income_tax_payer',
    });
  });

  it('asks about a conflict before anything else', () => {
    const c = { field: 'marital_status' as const, values: ['widow', 'married'] };
    expect(nextQuestion(elig, [c], new Set())).toEqual({
      kind: 'conflict',
      field: 'marital_status',
      conflict: c,
    });
  });

  it('skips fields the user does not know', () => {
    const skipped = new Set(['is_income_tax_payer', 'is_govt_employee'] as const);
    expect(nextQuestion(elig, [], new Set(skipped))).toEqual({ kind: 'field', field: 'is_rural' });
    expect(remainingQuestions(elig, [], new Set(skipped))).toBe(2);
    expect(skippedUndecided(elig, new Set(skipped))).toEqual([
      { id: 'pm_kisan', field: 'is_income_tax_payer' },
    ]);
  });

  it('nothing left → null', () => {
    expect(nextQuestion({ ...elig, undecided: [] }, [], new Set())).toBeNull();
  });
});
