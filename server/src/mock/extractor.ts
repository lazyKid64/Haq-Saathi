/**
 * Deterministic rule-based extractor (demo / mock mode, and fallback when the LLM
 * fails). Handles the scripted demo sentences in Hindi, Hinglish and English.
 * Rules: only set a field when it was actually said; keep the user's own words.
 */
import { dialect, matchAllCanonical, matchCanonical } from '../normalizers/dialect';
import { parseLandQuantity } from '../normalizers/land';
import { findNumbers } from '../normalizers/numbers';
import { cleanText, containsPhrase } from '../normalizers/text';
import {
  emptyProfile,
  type Conflict,
  type ExtractResult,
  type Profile,
  type ProfileField,
} from '../profile';

type Draft = {
  profile: Profile;
  confidence: Partial<Record<ProfileField, number>>;
  originalTerms: Partial<Record<ProfileField, string>>;
  conflicts: Conflict[];
};

function set<K extends ProfileField>(
  d: Draft,
  field: K,
  value: Profile[K],
  term: string,
  confidence: number,
) {
  if (d.profile[field] !== null) return; // first mention wins
  d.profile[field] = value;
  d.originalTerms[field] = term.trim();
  d.confidence[field] = confidence;
}

/** Splits into clauses on punctuation and conjunctions, then cleans each. */
function clauses(text: string): string[] {
  return text
    .split(/[,.;!?।|\n]+|\s(?:aur|and|लेकिन|और|but|par|lekin)\s/i)
    .map((c) => cleanText(c))
    .filter(Boolean);
}

function hasAny(clause: string, terms: string[]): string | null {
  const sorted = [...terms].sort((a, b) => b.length - a.length);
  return sorted.find((t) => containsPhrase(clause, t)) ?? null;
}

function isNegated(clause: string): boolean {
  return dialect().negation.some((n) => containsPhrase(clause, n));
}

const POSSESSION = [
  'hai',
  'hain',
  'he',
  'है',
  'हैं',
  'have',
  'has',
  'own',
  'mere paas',
  'मेरे पास',
  'paas',
  'पास',
];
const DEATH = [
  'guzar',
  'gujar',
  'mar gaye',
  'mar gaya',
  'nahi rahe',
  'expired',
  'died',
  'passed away',
  'गुजर',
  'गुज़र',
  'नहीं रहे',
  'मर गए',
  'swargwas',
  'स्वर्गवास',
];
const AGE_WORDS = ['umar', 'umr', 'umra', 'age', 'aayu', 'ayu', 'उम्र', 'उमर', 'आयु'];
const YEAR_WORDS = ['saal', 'sal', 'baras', 'varsh', 'years', 'year', 'yrs', 'साल', 'वर्ष', 'बरस'];
const INCOME_WORDS = [
  'kamai',
  'kamaai',
  'aamdani',
  'amdani',
  'income',
  'salary',
  'कमाई',
  'आमदनी',
  'आय',
];
const MONTH_WORDS = ['mahina', 'mahine', 'mahinā', 'month', 'monthly', 'महीना', 'महीने', 'मासिक'];
const CITY_WORDS = ['shahar', 'sheher', 'city', 'town', 'शहर'];
const NAME_STOP = new Set([
  'a',
  'an',
  'the',
  'ek',
  'yahan',
  'yaha',
  'bhi',
  'to',
  'toh',
  'ji',
  'haan',
  'nahi',
  'widow',
  'vidhwa',
  'bewa',
  'kisan',
  'kisaan',
  'farmer',
  'mazdoor',
  'majdoor',
  'garib',
  'gareeb',
  'pareshan',
  'bahut',
  'akeli',
  'akela',
  'vidhur',
  'विधवा',
  'किसान',
  'मजदूर',
  'एक',
  'बहुत',
]);

const STATES: Array<[string, string[]]> = [
  ['Uttar Pradesh', ['uttar pradesh', 'up', 'उत्तर प्रदेश', 'यूपी']],
  ['Bihar', ['bihar', 'बिहार']],
  ['Rajasthan', ['rajasthan', 'राजस्थान']],
  ['Madhya Pradesh', ['madhya pradesh', 'mp', 'मध्य प्रदेश']],
  ['Maharashtra', ['maharashtra', 'महाराष्ट्र']],
  ['Gujarat', ['gujarat', 'गुजरात']],
  ['West Bengal', ['west bengal', 'bengal', 'paschim bang', 'पश्चिम बंगाल', 'বাংলা']],
  ['Jharkhand', ['jharkhand', 'झारखंड']],
  ['Chhattisgarh', ['chhattisgarh', 'छत्तीसगढ़']],
  ['Odisha', ['odisha', 'orissa', 'ओडिशा']],
  ['Haryana', ['haryana', 'हरियाणा']],
  ['Punjab', ['punjab', 'पंजाब', 'ਪੰਜਾਬ']],
  ['Uttarakhand', ['uttarakhand', 'उत्तराखंड']],
  ['Himachal Pradesh', ['himachal', 'himachal pradesh', 'हिमाचल']],
  ['Assam', ['assam', 'असम', 'অসম']],
  ['Tamil Nadu', ['tamil nadu', 'तमिलनाडु', 'தமிழ்நாடு']],
  ['Karnataka', ['karnataka', 'कर्नाटक', 'ಕರ್ನಾಟಕ']],
  ['Kerala', ['kerala', 'केरल', 'കേരളം']],
  ['Telangana', ['telangana', 'तेलंगाना', 'తెలంగాణ']],
  ['Andhra Pradesh', ['andhra pradesh', 'andhra', 'आंध्र प्रदेश', 'ఆంధ్రప్రదేశ్']],
  ['Delhi', ['delhi', 'दिल्ली']],
];

function titleCase(s: string): string {
  return /^[a-z]/.test(s) ? s.charAt(0).toUpperCase() + s.slice(1) : s;
}

function extractName(raw: string, d: Draft) {
  const patterns = [
    /(?:mera\s+naam|meraa\s+naam|my\s+name\s+is|naam)\s+([\p{L}\p{M}]+)/iu,
    /(?:मेरा\s+नाम|नाम)\s+([\p{L}\p{M}]+)/u,
    /(?:^|\s)(?:main|mai|mein|मैं|में)\s+([\p{L}\p{M}]+)\s+(?:hoon|hun|hu|हूँ|हूं|हु)/iu,
    /\b(?:i\s+am|i'm)\s+([A-Z][a-z]+)/u,
  ];
  for (const re of patterns) {
    const m = raw.match(re);
    if (!m) continue;
    const name = m[1];
    if (NAME_STOP.has(name.toLowerCase())) continue;
    const d0 = dialect();
    const allTerms = [
      ...Object.values(d0.marital_status).flat(),
      ...Object.values(d0.keywords).flat(),
      ...Object.values(d0.gender).flat(),
    ].map((t) => t.toLowerCase());
    if (allTerms.includes(name.toLowerCase())) continue;
    if (findNumbers(name, { strict: false }).length) continue;
    set(d, 'name', titleCase(name), name, 0.85);
    return;
  }
}

export function mockExtract(transcript: string): ExtractResult {
  const d: Draft = { profile: emptyProfile(), confidence: {}, originalTerms: {}, conflicts: [] };
  const dict = dialect();
  const kw = dict.keywords;
  const parts = clauses(transcript);
  const full = cleanText(transcript);

  extractName(transcript, d);

  // Marital status (+ conflict detection with a living husband).
  const maritalHits = matchAllCanonical(transcript, dict.marital_status);
  let husbandAlive: string | null = null;
  for (const c of parts) {
    const h = hasAny(c, kw.husband);
    if (h && !isNegated(c) && !hasAny(c, DEATH)) husbandAlive = c;
  }
  const widowHit = maritalHits.find((h) => h.value === 'widow');
  if (widowHit && husbandAlive) {
    d.conflicts.push({
      field: 'marital_status',
      values: ['widow', 'married'],
      terms: [widowHit.term, husbandAlive],
    });
  } else if (maritalHits.length) {
    set(
      d,
      'marital_status',
      maritalHits[0].value as Profile['marital_status'],
      maritalHits[0].term,
      0.9,
    );
  } else if (husbandAlive) {
    set(d, 'marital_status', 'married', husbandAlive, 0.7);
  }

  // Gender: explicit words, else implied by widow/widower (a gendered word).
  const g = matchCanonical(transcript, dict.gender);
  if (g) set(d, 'gender', g.value as Profile['gender'], g.term, 0.9);
  else if (widowHit || maritalHits.some((h) => h.value === 'widower')) {
    const hit = widowHit ?? maritalHits.find((h) => h.value === 'widower')!;
    set(d, 'gender', dict.gender_from_marital[hit.value] as Profile['gender'], hit.term, 0.9);
  }

  // Land.
  const land = parseLandQuantity(transcript);
  for (const c of parts) {
    const farm = hasAny(c, kw.farmland);
    const q = parseLandQuantity(c);
    if (!farm && !q) continue;
    if (isNegated(c) && (farm || q)) {
      set(d, 'owns_farmland', false, c, 0.85);
      break;
    }
    if (q || (farm && hasAny(c, POSSESSION))) {
      set(d, 'owns_farmland', true, q?.term ?? farm ?? c, 0.85);
      break;
    }
  }
  if (land && d.profile.owns_farmland !== false) {
    set(d, 'land_value', land.value, land.term, 0.85);
    set(d, 'land_unit', land.unit, land.term, 0.9);
  }

  for (const c of parts) {
    const nums = findNumbers(c, { strict: true });
    const tokens = c.split(' ');

    // Age: "umar 45", "45 saal", "pachees saal ki hoon".
    if (d.profile.age === null && nums.length) {
      const ageWord = hasAny(c, AGE_WORDS);
      const yearWord = hasAny(c, YEAR_WORDS);
      const nearYear = nums.find((n) => YEAR_WORDS.includes(tokens[n.end] ?? ''));
      const pick = nearYear ?? (ageWord ? nums[0] : undefined);
      if (
        pick &&
        (ageWord || yearWord) &&
        pick.value >= 1 &&
        pick.value <= 120 &&
        Number.isInteger(pick.value)
      ) {
        if (!hasAny(c, MONTH_WORDS) && !hasAny(c, INCOME_WORDS)) {
          set(d, 'age', pick.value, tokens.slice(pick.start, pick.end).join(' '), 0.9);
        }
      }
    }

    // Children.
    const kid = hasAny(c, kw.children);
    if (kid && d.profile.children_count === null) {
      const kidIdx = tokens.findIndex((t) => kw.children.includes(t));
      const n = nums.find((x) => x.end === kidIdx || x.end === kidIdx - 1) ?? nums[0];
      if (n && Number.isInteger(n.value))
        set(d, 'children_count', n.value, tokens.slice(n.start, kidIdx + 1).join(' '), 0.9);
      else if (isNegated(c)) set(d, 'children_count', 0, c, 0.8);
    }

    // Income.
    if (hasAny(c, INCOME_WORDS) && nums.length && d.profile.annual_income === null) {
      const monthly = !!hasAny(c, MONTH_WORDS);
      const n = nums[nums.length - 1];
      set(d, 'annual_income', monthly ? n.value * 12 : n.value, c, 0.75);
    }

    // Yes/no style facts.
    const bool = (field: ProfileField, terms: string[]) => {
      const hit = hasAny(c, terms);
      if (hit) set(d, field, !isNegated(c) as never, c, 0.9);
    };
    bool('has_bpl_card', kw.bpl);
    bool('has_ration_card', kw.ration);
    bool('has_lpg_connection', kw.lpg);
    bool('has_aadhaar', kw.aadhaar);
    bool('has_bank_account', kw.bank);
    bool('is_income_tax_payer', kw.income_tax);
    bool('is_govt_employee', kw.govt_job);

    // Occupation (only the speaker's — skip clauses about the husband).
    if (!hasAny(c, kw.husband)) {
      const farmer = hasAny(c, kw.farmer);
      const lab = hasAny(c, kw.labourer);
      if (farmer && !isNegated(c)) set(d, 'occupation', 'farmer', farmer, 0.8);
      else if (lab && !isNegated(c)) set(d, 'occupation', 'labourer', lab, 0.8);
    }

    // Rural / urban.
    const rural = hasAny(c, kw.rural);
    if (rural) set(d, 'is_rural', true, rural, 0.8);
    else {
      const city = hasAny(c, CITY_WORDS);
      if (city && !isNegated(c)) set(d, 'is_rural', false, city, 0.7);
    }
  }

  // House type.
  const house = matchCanonical(transcript, dict.house_type);
  if (house) set(d, 'house_type', house.value as Profile['house_type'], house.term, 0.85);

  // State & district.
  for (const [state, names] of STATES) {
    const hit = names.find((n) => n.length > 2 && containsPhrase(full, n));
    if (hit) {
      set(d, 'state', state, hit, 0.85);
      break;
    }
  }
  const dm =
    transcript.match(/(?:zila|zilla|jila|jilla|district|ज़िला|जिला)\s+([\p{L}\p{M}]+)/iu) ??
    transcript.match(/([\p{L}\p{M}]+)\s+(?:zila|zile|jila|jile|district|ज़िले|जिले|ज़िला|जिला)/iu);
  if (dm && !NAME_STOP.has(dm[1].toLowerCase())) set(d, 'district', titleCase(dm[1]), dm[1], 0.75);

  return { ...d, source: 'rules' };
}
