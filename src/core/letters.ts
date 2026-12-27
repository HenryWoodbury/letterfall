import type { Rng } from './rng';

export const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
export const VOWELS = 'AEIOU';

// Vowels come up 20% more often than with equal odds for all letters.
export const VOWEL_SHARE = (VOWELS.length / ALPHABET.length) * 1.2;

// Within this many squares in a row, only the keyword's letters can come up twice.
export const REPEAT_WINDOW = 10;

// Never two of these in play at once, unless the keyword has them.
export const ONE_AT_A_TIME = 'X';

// `recent` holds the latest letters dealt, newest last; `inPlay` those not yet cleared.
export type LetterSource = (rng: Rng, recent: string, keyword: string, inPlay?: string) => string;

export const dealLetter: LetterSource = (rng, recent, keyword, inPlay = '') => {
  const exempt = keyword.toUpperCase();
  const blocked = recent.slice(-(REPEAT_WINDOW - 1));
  const taken = (l: string) =>
    blocked.includes(l) || (ONE_AT_A_TIME.includes(l) && inPlay.includes(l));
  const last = recent.slice(-1);
  const free = [...ALPHABET].filter((l) => l !== last && (exempt.includes(l) || !taken(l)));
  const vowels = free.filter((l) => VOWELS.includes(l));
  const consonants = free.filter((l) => !VOWELS.includes(l));
  const pool = vowels.length > 0 && rng() < VOWEL_SHARE ? vowels : consonants;
  return pool[Math.floor(rng() * pool.length)]!;
};
