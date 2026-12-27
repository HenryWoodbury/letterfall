import { pick, type Rng } from './rng';

export const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
export const VOWELS = 'AEIOU';

// Vowels come up 20% more often than with equal odds for all letters.
export const VOWEL_SHARE = (VOWELS.length / ALPHABET.length) * 1.2;

// Within this many squares in a row, only the keyword's letters can come up twice.
export const REPEAT_WINDOW = 10;

// Never two of these in play at once, unless the keyword has them.
export const ONE_AT_A_TIME = 'X';

// Never dealt while one is in play, keyword or not.
export const NEVER_PAIRED = 'QZ';

// `recent` holds the latest letters dealt, newest last; `inPlay` what is in play reads.
export type LetterSource = (rng: Rng, recent: string, keyword: string, inPlay?: string) => string;

export const dealLetter: LetterSource = (rng, recent, keyword, inPlay = '') => {
  const exempt = keyword.toUpperCase();
  const blocked = recent.slice(-(REPEAT_WINDOW - 1));
  const last = recent.slice(-1);
  const held = (rule: string, l: string) => rule.includes(l) && inPlay.includes(l);
  const free = [...ALPHABET].filter(
    (l) =>
      l !== last &&
      !held(NEVER_PAIRED, l) &&
      (exempt.includes(l) || !(blocked.includes(l) || held(ONE_AT_A_TIME, l))),
  );
  const vowels = free.filter((l) => VOWELS.includes(l));
  const consonants = free.filter((l) => !VOWELS.includes(l));
  const pool = vowels.length > 0 && rng() < VOWEL_SHARE ? vowels : consonants;
  return pick(rng, pool)!;
};
