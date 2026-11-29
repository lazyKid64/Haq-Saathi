import fs from 'node:fs';
import path from 'node:path';

/** server/data — same relative location from src/lib and dist/lib. */
export const DATA_DIR = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : path.resolve(__dirname, '..', '..', 'data');

const cache = new Map<string, unknown>();

export function loadData<T>(file: string): T {
  if (!cache.has(file)) {
    const raw = fs.readFileSync(path.join(DATA_DIR, file), 'utf8');
    cache.set(file, JSON.parse(raw));
  }
  return cache.get(file) as T;
}
