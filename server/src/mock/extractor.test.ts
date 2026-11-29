import { describe, expect, it } from 'vitest';
import { mockExtract } from './extractor';

const SUNITA_HINGLISH =
  'Main Sunita hoon, vidhwa hoon, umar 45, do bachche hain, do bigha zameen hai, BPL card hai, gas connection nahi hai';
const SUNITA_HINDI =
  'मैं सुनीता हूँ, विधवा हूँ, उम्र 45 साल, दो बच्चे हैं, दो बीघा ज़मीन है, बीपीएल कार्ड है, गैस कनेक्शन नहीं है';
const SUNITA_ENGLISH =
  'My name is Sunita. I am a widow, I am 45 years old, I have two children, I have two bigha land, I have a BPL card, I do not have a gas connection';

const expected = {
  name: expect.stringMatching(/^(Sunita|सुनीता)$/),
  gender: 'female',
  marital_status: 'widow',
  age: 45,
  children_count: 2,
  owns_farmland: true,
  land_value: 2,
  land_unit: 'bigha',
  has_bpl_card: true,
  has_lpg_connection: false,
};

describe('mock extractor — Sunita demo persona', () => {
  it.each([
    ['Hinglish', SUNITA_HINGLISH],
    ['Hindi', SUNITA_HINDI],
    ['English', SUNITA_ENGLISH],
  ])('%s', (_label, text) => {
    const r = mockExtract(text);
    expect(r.profile).toMatchObject(expected);
    expect(r.conflicts).toEqual([]);
    expect(r.source).toBe('rules');
  });

  it('never invents unmentioned fields', () => {
    const r = mockExtract(SUNITA_HINGLISH);
    expect(r.profile.is_rural).toBeNull();
    expect(r.profile.house_type).toBeNull();
    expect(r.profile.is_income_tax_payer).toBeNull();
    expect(r.profile.annual_income).toBeNull();
    expect(r.profile.state).toBeNull();
    expect(r.confidence.is_rural).toBeUndefined();
  });

  it('keeps original terms and gives confidences', () => {
    const r = mockExtract(SUNITA_HINGLISH);
    expect(r.originalTerms.marital_status).toBe('vidhwa');
    expect(r.originalTerms.land_value).toBe('do bigha');
    expect(r.confidence.age).toBeGreaterThan(0.8);
  });
});

describe('mock extractor — other sentences', () => {
  it('number words for age ("pachees saal")', () => {
    expect(mockExtract('meri umar pachees saal hai').profile.age).toBe(25);
  });

  it('dialect: bewa, mitti ka ghar, gaon', () => {
    const r = mockExtract('main bewa hoon, gaon mein mitti ka ghar hai');
    expect(r.profile).toMatchObject({
      marital_status: 'widow',
      house_type: 'kaccha',
      is_rural: true,
    });
  });

  it('no land', () => {
    expect(mockExtract('mere paas zameen nahi hai').profile.owns_farmland).toBe(false);
  });

  it("husband is a farmer → not the speaker's occupation", () => {
    const r = mockExtract('mere pati kisan hain');
    expect(r.profile.occupation).toBeNull();
    expect(r.profile.marital_status).toBe('married');
  });

  it('contradiction: living husband + widow → conflict, no guess', () => {
    const r = mockExtract('pati kisan hain, main vidhwa hoon');
    expect(r.profile.marital_status).toBeNull();
    expect(r.conflicts).toEqual([
      expect.objectContaining({ field: 'marital_status', values: ['widow', 'married'] }),
    ]);
  });

  it('husband passed away is not a conflict', () => {
    const r = mockExtract('mere pati guzar gaye, main vidhwa hoon');
    expect(r.conflicts).toEqual([]);
    expect(r.profile.marital_status).toBe('widow');
  });

  it('monthly income converted to annual', () => {
    expect(mockExtract('mahine ki kamai 5000 hai').profile.annual_income).toBe(60000);
  });

  it('state and district', () => {
    const r = mockExtract('main Bihar ke Gaya zile se hoon');
    expect(r.profile.state).toBe('Bihar');
    expect(r.profile.district).toBe('Gaya');
  });

  it('empty input → empty profile', () => {
    const r = mockExtract('');
    expect(Object.values(r.profile).every((v) => v === null)).toBe(true);
  });
});
