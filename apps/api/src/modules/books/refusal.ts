import { ConflictException, HttpException } from '@nestjs/common';

/**
 * The database refuses with a message that starts "L1:" or "G-<n>:" (migrations 2026123011… on).
 * This turns such a refusal into a 409 that carries the database's own words, so the screen says
 * exactly what the guard said; anything else is thrown on unchanged.
 */
export function asRefusal(e: unknown): never {
  if (e instanceof HttpException) throw e;
  const text = e instanceof Error ? e.message : String(e);
  const m = /((?:L1|G-\d+): [^\n"]+)/.exec(text);
  if (m) {
    const words = m[1].trim();
    const code = words.startsWith('G-') ? words.slice(0, words.indexOf(':')) : 'L1';
    throw new ConflictException({ code: `BOOKS_${code.replace('-', '')}`, message: words });
  }
  throw e;
}

/** Runs `f`, turning a refusal of the database into a 409 (see asRefusal). */
export async function refused<T>(f: () => Promise<T>): Promise<T> {
  try {
    return await f();
  } catch (e) {
    return asRefusal(e);
  }
}
