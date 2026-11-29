export type LangCode =
  | 'hi'
  | 'en'
  | 'hinglish'
  | 'bn'
  | 'mr'
  | 'te'
  | 'ta'
  | 'gu'
  | 'ur'
  | 'kn'
  | 'or'
  | 'ml'
  | 'pa'
  | 'as';

export interface Language {
  code: LangCode;
  /** Name in its own script (tile title). */
  native: string;
  english: string;
  /** BCP-47 tag for speech recognition. */
  stt: string;
  /** BCP-47 tag for speech synthesis. */
  tts: string;
  dir: 'ltr' | 'rtl';
  /** Extra spellings people say or type (lower-case). Used for voice selection. */
  aliases: string[];
}

/** The 14 supported languages, in picker order (§5). */
export const LANGUAGES: Language[] = [
  {
    code: 'hi',
    native: 'हिन्दी',
    english: 'Hindi',
    stt: 'hi-IN',
    tts: 'hi-IN',
    dir: 'ltr',
    aliases: ['hindi', 'hindee', 'हिंदी', 'हिन्दी', 'hindustani'],
  },
  {
    code: 'en',
    native: 'English',
    english: 'English',
    stt: 'en-IN',
    tts: 'en-IN',
    dir: 'ltr',
    aliases: ['english', 'angrezi', 'angreji', 'इंग्लिश', 'अंग्रेज़ी', 'अंग्रेजी'],
  },
  {
    code: 'hinglish',
    native: 'Hinglish',
    english: 'Hindi + English',
    stt: 'hi-IN',
    tts: 'hi-IN',
    dir: 'ltr',
    aliases: ['hinglish', 'hinglis', 'हिंग्लिश'],
  },
  {
    code: 'bn',
    native: 'বাংলা',
    english: 'Bengali',
    stt: 'bn-IN',
    tts: 'bn-IN',
    dir: 'ltr',
    aliases: ['bengali', 'bangla', 'bangali', 'বাংলা', 'बंगाली', 'बांग्ला'],
  },
  {
    code: 'mr',
    native: 'मराठी',
    english: 'Marathi',
    stt: 'mr-IN',
    tts: 'mr-IN',
    dir: 'ltr',
    aliases: ['marathi', 'मराठी'],
  },
  {
    code: 'te',
    native: 'తెలుగు',
    english: 'Telugu',
    stt: 'te-IN',
    tts: 'te-IN',
    dir: 'ltr',
    aliases: ['telugu', 'telgu', 'తెలుగు', 'तेलुगु'],
  },
  {
    code: 'ta',
    native: 'தமிழ்',
    english: 'Tamil',
    stt: 'ta-IN',
    tts: 'ta-IN',
    dir: 'ltr',
    aliases: ['tamil', 'tamizh', 'thamizh', 'தமிழ்', 'तमिल'],
  },
  {
    code: 'gu',
    native: 'ગુજરાતી',
    english: 'Gujarati',
    stt: 'gu-IN',
    tts: 'gu-IN',
    dir: 'ltr',
    aliases: ['gujarati', 'gujrati', 'ગુજરાતી', 'गुजराती'],
  },
  {
    code: 'ur',
    native: 'اردو',
    english: 'Urdu',
    stt: 'ur-IN',
    tts: 'ur-IN',
    dir: 'rtl',
    aliases: ['urdu', 'اردو', 'उर्दू'],
  },
  {
    code: 'kn',
    native: 'ಕನ್ನಡ',
    english: 'Kannada',
    stt: 'kn-IN',
    tts: 'kn-IN',
    dir: 'ltr',
    aliases: ['kannada', 'kannad', 'canara', 'ಕನ್ನಡ', 'कन्नड़'],
  },
  {
    code: 'or',
    native: 'ଓଡ଼ିଆ',
    english: 'Odia',
    stt: 'or-IN',
    tts: 'or-IN',
    dir: 'ltr',
    aliases: ['odia', 'oriya', 'odiya', 'ଓଡ଼ିଆ', 'उड़िया', 'ओड़िया'],
  },
  {
    code: 'ml',
    native: 'മലയാളം',
    english: 'Malayalam',
    stt: 'ml-IN',
    tts: 'ml-IN',
    dir: 'ltr',
    aliases: ['malayalam', 'malyalam', 'മലയാളം', 'मलयालम'],
  },
  {
    code: 'pa',
    native: 'ਪੰਜਾਬੀ',
    english: 'Punjabi',
    stt: 'pa-IN',
    tts: 'pa-IN',
    dir: 'ltr',
    aliases: ['punjabi', 'panjabi', 'ਪੰਜਾਬੀ', 'पंजाबी'],
  },
  {
    code: 'as',
    native: 'অসমীয়া',
    english: 'Assamese',
    stt: 'as-IN',
    tts: 'as-IN',
    dir: 'ltr',
    aliases: ['assamese', 'asomiya', 'axomiya', 'অসমীয়া', 'असमिया'],
  },
];

export const LANG_CODES = LANGUAGES.map((l) => l.code);

export function getLanguage(code: string | null | undefined): Language | undefined {
  return LANGUAGES.find((l) => l.code === code);
}

export function isLangCode(code: unknown): code is LangCode {
  return typeof code === 'string' && LANG_CODES.includes(code as LangCode);
}
