import { cleanText, romanKey } from './text';

/**
 * Hindi number words 1–100 (Roman + Devanagari). Roman spellings are matched via
 * romanKey() so common variants (pachees/pachchis, chaubees/chaubis) all work.
 */
const HINDI_ROMAN: Array<[number, string[]]> = [
  [0, ['shunya', 'sunya', 'zero']],
  [1, ['ek']],
  [2, ['do', 'dau']],
  [3, ['teen', 'tin']],
  [4, ['char', 'chaar']],
  [5, ['paanch', 'panch', 'panc']],
  [6, ['chhe', 'chhah', 'chah', 'chheh', 'chhai']],
  [7, ['saat']],
  [8, ['aath']],
  [9, ['nau', 'no']],
  [10, ['das', 'dus']],
  [11, ['gyarah', 'gyaarah', 'gyara']],
  [12, ['barah', 'baarah', 'bara']],
  [13, ['terah', 'tera']],
  [14, ['chaudah', 'chauda', 'chodah']],
  [15, ['pandrah', 'pandrah', 'pandhra', 'pandra']],
  [16, ['solah', 'sola']],
  [17, ['satrah', 'satra']],
  [18, ['atharah', 'athaarah', 'athara']],
  [19, ['unnis', 'unnees']],
  [20, ['bees', 'bis']],
  [21, ['ikkis', 'ikkees']],
  [22, ['bais', 'baees', 'baais']],
  [23, ['teis', 'teyees', 'taees']],
  [24, ['chaubis', 'chaubees', 'chobis']],
  [25, ['pachees', 'pachchis', 'pacchis', 'pachis']],
  [26, ['chhabbis', 'chhabbees']],
  [27, ['sattais', 'sattaees', 'sataees']],
  [28, ['atthais', 'atthaees', 'athais']],
  [29, ['untees', 'untis']],
  [30, ['tees', 'tis']],
  [31, ['iktees', 'ikattis', 'ikatis']],
  [32, ['battees', 'battis']],
  [33, ['taintees', 'taintis', 'tentis']],
  [34, ['chauntees', 'chauntis', 'chontis']],
  [35, ['paintees', 'paintis', 'pentis']],
  [36, ['chhattees', 'chhattis']],
  [37, ['saintees', 'saintis', 'sentis']],
  [38, ['adtees', 'adtis', 'artis', 'artees']],
  [39, ['untaalis', 'untalees', 'untalis']],
  [40, ['chaalis', 'chalis', 'chalees']],
  [41, ['iktaalis', 'iktalees', 'iktalis']],
  [42, ['bayaalis', 'bayalis', 'bayalees']],
  [43, ['taintaalis', 'tentalis', 'taintalees']],
  [44, ['chavaalis', 'chavalis', 'chawalis']],
  [45, ['paintaalis', 'paintalis', 'pentalis', 'paintalees']],
  [46, ['chhiyaalis', 'chhiyalis', 'chhiyalees']],
  [47, ['saintaalis', 'saintalis', 'sentalis']],
  [48, ['adtaalis', 'adtalis', 'artalis']],
  [49, ['unchaas', 'unchas']],
  [50, ['pachaas', 'pachas']],
  [51, ['ikyaavan', 'ikyavan', 'ikyawan']],
  [52, ['baavan', 'bavan', 'bawan']],
  [53, ['tirpan', 'tirepan']],
  [54, ['chauvan', 'chauwan', 'chovan']],
  [55, ['pachpan']],
  [56, ['chhappan']],
  [57, ['sattaavan', 'sattavan', 'sattawan']],
  [58, ['atthaavan', 'atthavan', 'atthawan']],
  [59, ['unsath', 'unsaath']],
  [60, ['saath']],
  [61, ['iksath', 'iksaath']],
  [62, ['baasath', 'basath']],
  [63, ['tirsath', 'tiresath']],
  [64, ['chaunsath', 'chonsath']],
  [65, ['painsath', 'pensath']],
  [66, ['chhiyaasath', 'chhiyasath']],
  [67, ['sadsath', 'sarsath']],
  [68, ['adsath', 'arsath']],
  [69, ['unhattar']],
  [70, ['sattar']],
  [71, ['ikhattar', 'ikahattar']],
  [72, ['bahattar']],
  [73, ['tihattar']],
  [74, ['chauhattar']],
  [75, ['pachattar', 'pachhattar']],
  [76, ['chhihattar']],
  [77, ['satattar', 'sathattar']],
  [78, ['athattar']],
  [79, ['unaasi', 'unasi', 'unyasi']],
  [80, ['assi', 'asi']],
  [81, ['ikyaasi', 'ikyasi']],
  [82, ['bayaasi', 'bayasi']],
  [83, ['tiraasi', 'tirasi']],
  [84, ['chauraasi', 'chaurasi']],
  [85, ['pachaasi', 'pachasi']],
  [86, ['chhiyaasi', 'chhiyasi']],
  [87, ['sataasi', 'satasi', 'sattasi']],
  [88, ['athaasi', 'athasi', 'atthasi']],
  [89, ['navaasi', 'navasi', 'nawasi']],
  [90, ['nabbe', 'nabbey']],
  [91, ['ikyaanve', 'ikyanve']],
  [92, ['baanve', 'banve']],
  [93, ['tiraanve', 'tiranve']],
  [94, ['chauraanve', 'chauranve']],
  [95, ['pachaanve', 'pachanve']],
  [96, ['chhiyaanve', 'chhiyanve']],
  [97, ['sattaanve', 'sattanve']],
  [98, ['atthaanve', 'atthanve']],
  [99, ['ninyaanve', 'ninyanve']],
];

const HINDI_DEVANAGARI =
  'शून्य एक दो तीन चार पाँच छह सात आठ नौ दस ग्यारह बारह तेरह चौदह पंद्रह सोलह सत्रह अठारह उन्नीस बीस इक्कीस बाईस तेईस चौबीस पच्चीस छब्बीस सत्ताईस अट्ठाईस उनतीस तीस इकतीस बत्तीस तैंतीस चौंतीस पैंतीस छत्तीस सैंतीस अड़तीस उनतालीस चालीस इकतालीस बयालीस तैंतालीस चवालीस पैंतालीस छियालीस सैंतालीस अड़तालीस उनचास पचास इक्यावन बावन तिरपन चौवन पचपन छप्पन सत्तावन अट्ठावन उनसठ साठ इकसठ बासठ तिरसठ चौंसठ पैंसठ छियासठ सड़सठ अड़सठ उनहत्तर सत्तर इकहत्तर बहत्तर तिहत्तर चौहत्तर पचहत्तर छिहत्तर सतहत्तर अठहत्तर उन्यासी अस्सी इक्यासी बयासी तिरासी चौरासी पचासी छियासी सत्तासी अट्ठासी नवासी नब्बे इक्यानवे बानवे तिरानवे चौरानवे पचानवे छियानवे सत्तानवे अट्ठानवे निन्यानवे'.split(
    ' ',
  );
const DEVANAGARI_VARIANTS: Record<string, number> = { पांच: 5, छः: 6, छे: 6, पन्द्रह: 15 };

const ENGLISH: Record<string, number> = {
  zero: 0,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  thirteen: 13,
  fourteen: 14,
  fifteen: 15,
  sixteen: 16,
  seventeen: 17,
  eighteen: 18,
  nineteen: 19,
  twenty: 20,
  thirty: 30,
  forty: 40,
  fourty: 40,
  fifty: 50,
  sixty: 60,
  seventy: 70,
  eighty: 80,
  ninety: 90,
};

/** Words that multiply the running number. */
const HUNDRED = new Set(['sau', 'सौ', 'hundred']);
const SCALES: Record<string, number> = {
  hazaar: 1_000,
  hazar: 1_000,
  hajar: 1_000,
  hajaar: 1_000,
  हज़ार: 1_000,
  हजार: 1_000,
  thousand: 1_000,
  lakh: 100_000,
  lac: 100_000,
  lakhs: 100_000,
  laakh: 100_000,
  लाख: 100_000,
  crore: 10_000_000,
  crores: 10_000_000,
  karod: 10_000_000,
  karor: 10_000_000,
  करोड़: 10_000_000,
  करोड: 10_000_000,
  million: 1_000_000,
};

/** Fraction prefixes: "saade teen" = 3.5, "sava do" = 2.25, "paune do" = 1.75. */
const PREFIX_DELTA: Record<string, number> = {
  saade: 0.5,
  sade: 0.5,
  saadhe: 0.5,
  sadhe: 0.5,
  साढ़े: 0.5,
  साढे: 0.5,
  sava: 0.25,
  sawa: 0.25,
  सवा: 0.25,
  paune: -0.25,
  pone: -0.25,
  पौने: -0.25,
};

/** Standalone fractional numbers. */
const STANDALONE: Record<string, number> = {
  dedh: 1.5,
  dedhh: 1.5,
  derh: 1.5,
  डेढ़: 1.5,
  डेढ: 1.5,
  dhai: 2.5,
  dhaai: 2.5,
  adhai: 2.5,
  ढाई: 2.5,
  adha: 0.5,
  aadha: 0.5,
  आधा: 0.5,
  half: 0.5,
};

const ROMAN_MAP = new Map<string, number>();
for (const [n, words] of HINDI_ROMAN) {
  for (const w of words) {
    const k = romanKey(w);
    const prev = ROMAN_MAP.get(k);
    if (prev !== undefined && prev !== n) {
      throw new Error(`numbers.ts: romanKey collision "${w}" → ${k} (${prev} vs ${n})`);
    }
    ROMAN_MAP.set(k, n);
  }
}
const DEVANAGARI_MAP = new Map<string, number>(HINDI_DEVANAGARI.map((w, i) => [w, i]));
for (const [w, n] of Object.entries(DEVANAGARI_VARIANTS)) DEVANAGARI_MAP.set(w, n);

/** "Ambiguous" Hindi words that are also common non-number words. */
const AMBIGUOUS_ROMAN = new Set(['no', 'so', 'tin', 'asi', 'bis', 'tis', 'bara', 'tera', 'sola']);

type Tok =
  | { kind: 'num'; value: number }
  | { kind: 'hundred' }
  | { kind: 'scale'; value: number }
  | { kind: 'prefix'; value: number }
  | { kind: 'other' };

function classify(token: string, strict: boolean): Tok {
  if (/^\d+(\.\d+)?$/.test(token)) return { kind: 'num', value: Number(token) };
  if (token in PREFIX_DELTA) return { kind: 'prefix', value: PREFIX_DELTA[token] };
  if (token in STANDALONE) return { kind: 'num', value: STANDALONE[token] };
  if (HUNDRED.has(token)) return { kind: 'hundred' };
  if (token in SCALES) return { kind: 'scale', value: SCALES[token] };
  if (token in ENGLISH) return { kind: 'num', value: ENGLISH[token] };
  if (DEVANAGARI_MAP.has(token)) return { kind: 'num', value: DEVANAGARI_MAP.get(token)! };
  if (/^[a-z']+$/.test(token)) {
    if (strict && AMBIGUOUS_ROMAN.has(token)) return { kind: 'other' };
    const n = ROMAN_MAP.get(romanKey(token));
    if (n !== undefined) return { kind: 'num', value: n };
  }
  return { kind: 'other' };
}

export interface NumberMatch {
  value: number;
  /** Token index range [start, end) in the cleaned, space-split text. */
  start: number;
  end: number;
}

/**
 * Finds every number phrase in the text. Handles digits in any script, Hindi /
 * Hinglish / English number words, fraction prefixes (saade, sava, paune), dedh
 * and dhai, and scales (sau, hazaar, lakh, crore).
 */
export function findNumbers(text: string, opts: { strict?: boolean } = {}): NumberMatch[] {
  const tokens = cleanText(text).split(' ').filter(Boolean);
  const strict = opts.strict ?? true;
  const out: NumberMatch[] = [];

  let i = 0;
  while (i < tokens.length) {
    const start = i;
    let total = 0;
    let current: number | null = null;
    let pendingDelta = 0;
    let sawNumber = false;
    let lastWasNum = false;

    while (i < tokens.length) {
      const t = classify(tokens[i], strict);
      if (t.kind === 'prefix') {
        if (sawNumber) break; // a new number starts
        pendingDelta = t.value;
      } else if (t.kind === 'num') {
        // "twenty one" → 21 (adds when previous is a multiple of 10 and this < 10)
        if (lastWasNum && current !== null) {
          if (current >= 20 && current % 10 === 0 && t.value < 10) {
            current += t.value;
          } else break;
        } else {
          current = (current ?? 0) + t.value + pendingDelta;
          pendingDelta = 0;
        }
        sawNumber = true;
        lastWasNum = true;
      } else if (t.kind === 'hundred') {
        if (!sawNumber && pendingDelta === 0 && current === null) {
          // bare "sau" counts as 100 only in a number context
          current = 100;
        } else {
          current = (current ?? 1) * 100;
        }
        sawNumber = true;
        lastWasNum = false;
      } else if (t.kind === 'scale') {
        if (!sawNumber && current === null) break;
        total += (current ?? 1) * t.value;
        current = null;
        lastWasNum = false;
      } else {
        break;
      }
      i++;
    }

    if (sawNumber) {
      out.push({ value: round(total + (current ?? 0)), start, end: i });
    } else {
      i = start + 1;
    }
  }
  return out;
}

function round(n: number): number {
  return Math.round(n * 1000) / 1000;
}

/** The first number phrase in the text, or null. */
export function parseNumber(text: string, opts: { strict?: boolean } = {}): number | null {
  // A single-word answer is never "ambiguous" — "do" alone means 2.
  const single = cleanText(text).split(' ').length === 1;
  const m = findNumbers(text, { strict: single ? false : (opts.strict ?? true) });
  return m.length ? m[0].value : null;
}
