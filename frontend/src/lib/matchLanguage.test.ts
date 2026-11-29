import { describe, expect, it } from 'vitest';
import { matchLanguage } from './matchLanguage';
import { pickVoice } from './speechCapabilities';

describe('matchLanguage (voice language selection)', () => {
  it.each([
    ['Tamil', 'ta'],
    ['tamizh', 'ta'],
    ['বাংলা', 'bn'],
    ['Bangla', 'bn'],
    ['मराठी', 'mr'],
    ['Hindi', 'hi'],
    ['हिंदी', 'hi'],
    ['English', 'en'],
    ['angrezi', 'en'],
    ['Hinglish', 'hinglish'],
    ['oriya', 'or'],
    ['Odia', 'or'],
    ['Urdu', 'ur'],
    ['Asomiya', 'as'],
    ['Panjabi', 'pa'],
    ['malayalam', 'ml'],
    ['Kannada', 'kn'],
    ['Telugu', 'te'],
    ['Gujarati', 'gu'],
    ['mujhe tamil chahiye', 'ta'],
    ['Telegu', 'te'], // common mis-hearing
    ['Malyalam', 'ml'],
    ['Gujrati', 'gu'],
  ])('%s → %s', (input, code) => {
    expect(matchLanguage(input)).toBe(code);
  });

  it.each(['', 'hello', 'kya', 'pata nahi'])('no match for "%s"', (input) => {
    expect(matchLanguage(input)).toBeNull();
  });
});

describe('pickVoice', () => {
  const v = (lang: string, localService = false) =>
    ({ lang, localService, name: lang }) as SpeechSynthesisVoice;
  it('prefers an exact match, then the same language', () => {
    expect(pickVoice([v('en-US'), v('hi-IN')], 'hi-IN')?.lang).toBe('hi-IN');
    expect(pickVoice([v('ta_IN')], 'ta-IN')?.lang).toBe('ta_IN');
    expect(pickVoice([v('bn-BD')], 'bn-IN')?.lang).toBe('bn-BD');
  });
  it('returns null when the device has no voice for the language', () => {
    expect(pickVoice([v('en-US'), v('hi-IN')], 'or-IN')).toBeNull();
    expect(pickVoice([], 'hi-IN')).toBeNull();
  });
  it('prefers local (offline) voices', () => {
    expect(pickVoice([v('hi-IN'), v('hi-IN', true)], 'hi-IN')?.localService).toBe(true);
  });
});
