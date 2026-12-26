import type { Rng } from './rng';

export const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

export type LetterSource = (rng: Rng) => string;

export const uniformLetters: LetterSource = (rng) =>
  ALPHABET[Math.floor(rng() * ALPHABET.length)]!;
