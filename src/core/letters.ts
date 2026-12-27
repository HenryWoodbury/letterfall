import type { Rng } from './rng';

export const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
export const VOWELS = 'AEIOU';
export const COMMON_CONSONANTS = 'TNSHRDL';

// Vowels start 20% above equal odds; the consonants share the rest equally.
const VOWEL_SHARE = (VOWELS.length / ALPHABET.length) * 1.2;
const baseOdds = (letter: string) =>
  VOWELS.includes(letter)
    ? VOWEL_SHARE / VOWELS.length
    : (1 - VOWEL_SHARE) / (ALPHABET.length - VOWELS.length);

export const MAX_USEFUL_SHARE = 0.8;

// A boost above 1 makes vowels, common consonants and the extra letters more likely.
export type LetterSource = (rng: Rng, boost?: number, extra?: string) => string;

export const dealLetter: LetterSource = (rng, boost = 1, extra = '') => {
  const useful = VOWELS + COMMON_CONSONANTS + extra.toUpperCase();
  const letters = [...ALPHABET];
  const base = letters.reduce((sum, l) => sum + (useful.includes(l) ? baseOdds(l) : 0), 0);
  // The ceiling limits the boost and never lowers the starting odds.
  const share = Math.min(Math.max(MAX_USEFUL_SHARE, base), base * boost);
  let roll = rng();
  for (const l of letters) {
    roll -= baseOdds(l) * (useful.includes(l) ? share / base : (1 - share) / (1 - base));
    if (roll < 0) return l;
  }
  return 'Z';
};
