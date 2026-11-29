import { describe, expect, it } from 'vitest';
import { completeProfile, type Profile } from '../profile';
import { checkEligibility, evaluateScheme } from './engine';
import { getScheme, getSchemes } from './schemes';

const schemes = getSchemes();
const widow = getScheme('nsap_widow')!;

/** Demo persona after extraction: "Main Sunita hoon, vidhwa hoon, umar 45, do bachche
 * hain, do bigha zameen hai, BPL card hai, gas connection nahi hai". */
const sunita: Profile = completeProfile({
  name: 'Sunita',
  gender: 'female',
  marital_status: 'widow',
  age: 45,
  children_count: 2,
  owns_farmland: true,
  land_value: 2,
  land_unit: 'bigha',
  has_bpl_card: true,
  has_lpg_connection: false,
});

describe('schemes.json', () => {
  it('loads and validates exactly the 4 schemes', () => {
    expect(schemes.map((s) => s.id)).toEqual(['pm_kisan', 'nsap_widow', 'pmuy', 'pmay_g']);
  });
  it('every scheme has a source and a verified flag', () => {
    for (const s of schemes) {
      expect(s.sources.length).toBeGreaterThan(0);
      expect(typeof s.verified).toBe('boolean');
    }
  });
});

describe('Sunita persona', () => {
  it('is eligible for widow pension and PMUY right away', () => {
    const r = checkEligibility(sunita, schemes);
    expect(r.eligible).toEqual(['nsap_widow', 'pmuy']);
    expect(r.ineligible).toEqual([]);
  });

  it('PM-KISAN waits on the income-tax / govt-employee exclusions', () => {
    const r = checkEligibility(sunita, schemes);
    expect(r.undecided.find((u) => u.id === 'pm_kisan')?.missingFields).toEqual([
      'is_income_tax_payer',
      'is_govt_employee',
    ]);
  });

  it('PMAY-G is undecided on rural / house type', () => {
    const r = checkEligibility(sunita, schemes);
    expect(r.undecided.find((u) => u.id === 'pmay_g')?.missingFields).toEqual(
      expect.arrayContaining(['is_rural', 'house_type']),
    );
  });

  it('asks the question that resolves the most schemes first', () => {
    expect(checkEligibility(sunita, schemes).nextQuestion).toBe('is_income_tax_payer');
  });

  it('full follow-up path ends with 4 eligible schemes', () => {
    const answered = {
      ...sunita,
      is_income_tax_payer: false,
      is_govt_employee: false,
      is_rural: true,
      house_type: 'kaccha' as const,
    };
    const r = checkEligibility(answered, schemes);
    expect(r.eligible).toEqual(['pm_kisan', 'nsap_widow', 'pmuy', 'pmay_g']);
    expect(r.undecided).toEqual([]);
    expect(r.nextQuestion).toBeUndefined();
  });

  it('asks the follow-ups in a stable minimal order', () => {
    const answers: Partial<Profile> = {
      is_income_tax_payer: false,
      is_govt_employee: false,
      is_rural: true,
      house_type: 'kaccha',
    };
    let p = { ...sunita };
    const asked: string[] = [];
    for (let i = 0; i < 10; i++) {
      const q = checkEligibility(p, schemes).nextQuestion;
      if (!q) break;
      asked.push(q);
      p = { ...p, [q]: answers[q] };
    }
    expect(asked).toEqual(['is_income_tax_payer', 'is_govt_employee', 'is_rural', 'house_type']);
  });
});

describe('widow pension age bounds', () => {
  it.each([
    [39, 'ineligible'],
    [40, 'eligible'],
    [79, 'eligible'],
    [80, 'ineligible'],
  ] as const)('age %d → %s', (age, status) => {
    expect(evaluateScheme(widow, { ...sunita, age }).status).toBe(status);
  });

  it('gives a reason key when ineligible', () => {
    const r = evaluateScheme(widow, { ...sunita, age: 80 });
    expect(r).toEqual({ status: 'ineligible', reason: 'reason.not_met.age' });
  });
});

describe('exclusions and edge cases', () => {
  it('income-tax payer is excluded from PM-KISAN with a reason', () => {
    const r = checkEligibility({ ...sunita, is_income_tax_payer: true }, schemes);
    expect(r.ineligible).toContainEqual({ id: 'pm_kisan', reason: 'reason.income_tax_payer' });
  });

  it('pucca house → PMAY-G ineligible', () => {
    const r = checkEligibility({ ...sunita, is_rural: true, house_type: 'pucca' }, schemes);
    expect(r.ineligible.map((i) => i.id)).toContain('pmay_g');
  });

  it('soft exclusion (income) is applied only when known, never asked', () => {
    const p = {
      ...sunita,
      is_rural: true,
      house_type: 'none' as const,
      is_income_tax_payer: false,
      is_govt_employee: false,
    };
    expect(checkEligibility(p, schemes).eligible).toContain('pmay_g');
    expect(checkEligibility({ ...p, annual_income: 300000 }, schemes).ineligible).toContainEqual({
      id: 'pmay_g',
      reason: 'reason.income_above_limit',
    });
  });

  it('PMUY accepts a ration card when there is no BPL card', () => {
    const p = { ...sunita, has_bpl_card: false, has_ration_card: true };
    expect(checkEligibility(p, schemes).eligible).toContain('pmuy');
  });

  it('PMUY: has_bpl false and ration unknown → asks ration card', () => {
    const p = { ...sunita, has_bpl_card: false };
    const u = checkEligibility(p, schemes).undecided.find((x) => x.id === 'pmuy');
    expect(u?.missingFields).toEqual(['has_ration_card']);
  });

  it('existing LPG connection → PMUY ineligible', () => {
    const r = checkEligibility({ ...sunita, has_lpg_connection: true }, schemes);
    expect(r.ineligible).toContainEqual({
      id: 'pmuy',
      reason: 'reason.not_met.has_lpg_connection',
    });
  });

  it('empty profile: everything undecided, never "ineligible"', () => {
    const r = checkEligibility(completeProfile({}), schemes);
    expect(r.eligible).toEqual([]);
    expect(r.ineligible).toEqual([]);
    expect(r.undecided).toHaveLength(4);
    expect(r.nextQuestion).toBeDefined();
  });

  it('male farmer: only PM-KISAN path, no widow pension / PMUY', () => {
    const p = completeProfile({
      gender: 'male',
      age: 50,
      owns_farmland: true,
      is_income_tax_payer: false,
      is_govt_employee: false,
    });
    const r = checkEligibility(p, schemes);
    expect(r.eligible).toEqual(['pm_kisan']);
    expect(r.ineligible.map((i) => i.id)).toEqual(expect.arrayContaining(['nsap_widow', 'pmuy']));
  });
});
