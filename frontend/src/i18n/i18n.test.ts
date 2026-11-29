import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { formatIndianNumber, interpolate } from './format';
import { LANGUAGES } from './languages';

const DIR = path.resolve(__dirname, 'locales');
const load = (code: string) =>
  JSON.parse(fs.readFileSync(path.join(DIR, `${code}.json`), 'utf8')) as Record<string, unknown>;

const en = load('en');
const keys = Object.keys(en).filter((k) => k !== '_meta');
const placeholders = (s: string) => (s.match(/\{[a-z_]+\}/g) ?? []).sort().join(',');

describe('locale files', () => {
  it('there is exactly one file per supported language (14)', () => {
    const files = fs
      .readdirSync(DIR)
      .filter((f) => f.endsWith('.json'))
      .map((f) => f.replace('.json', ''));
    expect(files.sort()).toEqual(LANGUAGES.map((l) => l.code).sort());
    expect(LANGUAGES).toHaveLength(14);
  });

  describe.each(LANGUAGES.map((l) => l.code))('%s', (code) => {
    const data = load(code);

    it('has every key from en.json with a non-empty value', () => {
      const missing = keys.filter(
        (k) => typeof data[k] !== 'string' || !(data[k] as string).trim(),
      );
      expect(missing).toEqual([]);
    });

    it('has no keys that en.json lacks', () => {
      expect(Object.keys(data).filter((k) => k !== '_meta' && !(k in en))).toEqual([]);
    });

    it('keeps every {placeholder} exactly', () => {
      const bad = keys.filter((k) => placeholders(String(data[k])) !== placeholders(String(en[k])));
      expect(bad).toEqual([]);
    });

    it('contains no broken characters', () => {
      const bad = keys.filter((k) => String(data[k]).includes('�'));
      expect(bad).toEqual([]);
    });

    it('declares its review status honestly', () => {
      const meta = data._meta as { status?: string } | undefined;
      expect(meta?.status).toBeTruthy();
      if (code !== 'en' && code !== 'hi') expect(meta!.status).toMatch(/needs native review/);
    });

    it('has yes/no word lists for voice answers', () => {
      expect(String(data['voice.yes_words']).split('|').length).toBeGreaterThan(1);
      expect(String(data['voice.no_words']).split('|').length).toBeGreaterThan(1);
    });
  });
});

describe('format helpers', () => {
  it('interpolates placeholders and leaves unknown ones visible', () => {
    expect(interpolate('{name} ji, {n}', { name: 'Sunita', n: 3 })).toBe('Sunita ji, 3');
    expect(interpolate('{x}', {})).toBe('{x}');
  });
  it('formats rupees the Indian way', () => {
    expect(formatIndianNumber(150000)).toBe('1,50,000');
    expect(formatIndianNumber(6000)).toBe('6,000');
    expect(formatIndianNumber(12345678)).toBe('1,23,45,678');
    expect(formatIndianNumber(300)).toBe('300');
  });
});
