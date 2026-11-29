import { describe, expect, it } from 'vitest';
import {
  findNumbers,
  normalizeEnum,
  normalizeLandUnit,
  parseLandQuantity,
  parseNumber,
  parseYesNo,
  toAcres,
  toAsciiDigits,
} from './index';

describe('spec examples (§7)', () => {
  it.each([
    ['saade teen', 3.5],
    ['dedh', 1.5],
    ['dhai', 2.5],
    ['pachees', 25],
    ['dedh lakh', 150000],
  ])('%s → %d', (input, expected) => {
    expect(parseNumber(input)).toBe(expected);
  });

  it('"do bigha" → {2, bigha}', () => {
    expect(parseLandQuantity('do bigha')).toMatchObject({ value: 2, unit: 'bigha' });
  });
});

describe('Hindi / Hinglish numbers', () => {
  it.each([
    ['sava do', 2.25],
    ['paune do', 1.75],
    ['saade teen sau', 350],
    ['dhai hazaar', 2500],
    ['do sau pachaas', 250],
    ['ek lakh pachaas hazaar', 150000],
    ['teen lakh', 300000],
    ['do crore', 20000000],
    ['pachchis', 25],
    ['pacchis', 25],
    ['chaubees', 24],
    ['chhabbis', 26],
    ['saath', 60],
    ['saat', 7],
    ['sattar', 70],
    ['nabbe', 90],
    ['umar pachees saal', 25],
    ['पच्चीस', 25],
    ['पैंतालीस', 45],
    ['साढ़े तीन', 3.5],
    ['डेढ़ लाख', 150000],
    ['ढाई', 2.5],
    ['सौ', 100],
  ])('%s → %d', (input, expected) => {
    expect(parseNumber(input)).toBe(expected);
  });
});

describe('English + digits in any script', () => {
  it.each([
    ['forty five', 45],
    ['twenty one', 21],
    ['two hundred fifty', 250],
    ['one lakh', 100000],
    ['45', 45],
    ['1,50,000', 150000],
    ['1.5 lakh', 150000],
    ['४५', 45],
    ['৪৫', 45],
    ['௪௫', 45],
    ['۴۵', 45],
    ['੪੫', 45],
    ['I am 45 years old', 45],
  ])('%s → %d', (input, expected) => {
    expect(parseNumber(input)).toBe(expected);
  });

  it('converts digits of every Indic script', () => {
    expect(toAsciiDigits('०१२ ০১২ ੦੧੨ ૦૧૨ ୦୧୨ ௦௧௨ ౦౧౨ ೦೧೨ ൦൧൨ ۰۱۲')).toBe(
      '012 012 012 012 012 012 012 012 012 012',
    );
  });

  it('returns null when there is no number', () => {
    expect(parseNumber('pata nahi')).toBeNull();
    expect(parseNumber('')).toBeNull();
  });

  it('finds several numbers in one sentence', () => {
    const vals = findNumbers('umar 45, do bachche, teen bigha').map((m) => m.value);
    expect(vals).toEqual([45, 2, 3]);
  });

  it('does not read English "no"/"so" as numbers inside sentences', () => {
    expect(findNumbers('no I do not know so tell me')).toEqual([
      expect.objectContaining({ value: 2 }), // "do" is genuinely ambiguous; kept
    ]);
  });
});

describe('yes / no', () => {
  it.each([
    ['haan', 'hinglish', true],
    ['ji haan', 'hi', true],
    ['हाँ', 'hi', true],
    ['हां जी', 'hi', true],
    ['yes', 'en', true],
    ['ஆம்', 'ta', true],
    ['হ্যাঁ', 'bn', true],
    ['అవును', 'te', true],
    ['हो', 'mr', true],
    ['nahi', 'hinglish', false],
    ['नहीं', 'hi', false],
    ['no', 'en', false],
    ['இல்லை', 'ta', false],
    ['নাহি', 'bn', null],
    ['gas connection nahi hai', 'hinglish', false],
  ] as const)('%s (%s) → %s', (text, lang, expected) => {
    expect(parseYesNo(text, lang).value).toBe(expected);
  });

  it.each(['pata nahi', 'पता नहीं', "I don't know", 'தெரியாது'])('"%s" is unknown, not no', (t) => {
    expect(parseYesNo(t, 'hi')).toEqual({ value: null, confidence: 0 });
  });

  it('"हो" is not yes in Hindi (only Marathi)', () => {
    expect(parseYesNo('हो', 'hi').value).toBeNull();
  });

  it('mixed yes+no is treated as no with low confidence', () => {
    const r = parseYesNo('haan nahi hai', 'hinglish');
    expect(r.value).toBe(false);
    expect(r.confidence).toBeLessThan(0.8);
  });
});

describe('dialect / enums', () => {
  it.each([
    ['bewa', 'marital_status', 'widow'],
    ['vidhwa', 'marital_status', 'widow'],
    ['विधवा', 'marital_status', 'widow'],
    ['kachcha ghar', 'house_type', 'kaccha'],
    ['mitti ka ghar', 'house_type', 'kaccha'],
    ['pakka ghar', 'house_type', 'pucca'],
    ['female', 'gender', 'female'],
    ['mahila', 'gender', 'female'],
  ] as const)('%s → %s=%s', (text, field, expected) => {
    expect(normalizeEnum(field, text)).toBe(expected);
  });

  it('land units', () => {
    expect(normalizeLandUnit('बीघा')).toBe('bigha');
    expect(normalizeLandUnit('ekad')).toBe('acre');
    expect(normalizeLandUnit('marla')).toBe('marla'); // unknown kept as said
  });
});

describe('land quantities & acres (display only)', () => {
  it.each([
    ['do bigha zameen hai', 2, 'bigha'],
    ['saade teen acre', 3.5, 'acre'],
    ['2.5 ekad', 2.5, 'acre'],
    ['दो बीघा', 2, 'bigha'],
    ['das guntha', 10, 'guntha'],
  ])('%s', (text, value, unit) => {
    expect(parseLandQuantity(text)).toMatchObject({ value, unit });
  });

  it('keeps the original words', () => {
    expect(parseLandQuantity('mere paas do bigha zameen hai')?.term).toBe('do bigha');
  });

  it('converts to approximate acres', () => {
    expect(toAcres(2, 'bigha')).toBe(1.24);
    expect(toAcres(2, 'bigha', 'West Bengal')).toBe(0.66);
    expect(toAcres(1, 'hectare')).toBe(2.47);
    expect(toAcres(40, 'guntha')).toBe(1);
    expect(toAcres(1, 'marla')).toBeNull();
  });
});
