import { describe, expect, it } from 'vitest';
import {
  ALPHABET,
  COMMON_CONSONANTS,
  dealLetter,
  MAX_USEFUL_SHARE,
  VOWELS,
} from '../src/core/letters';
import { createRng } from '../src/core/rng';

const deal = (boost: number, extra = '') => {
  const rng = createRng(1);
  return Array.from({ length: 100_000 }, () => dealLetter(rng, boost, extra));
};
const share = (dealt: string[], pool: string) =>
  dealt.filter((l) => pool.includes(l)).length / dealt.length;

describe('letters', () => {
  it('deals every letter, with vowels 20% above equal odds', () => {
    const dealt = deal(1);
    expect(new Set(dealt).size).toBe(ALPHABET.length);
    expect(share(dealt, VOWELS)).toBeCloseTo((5 / 26) * 1.2, 2);
  });

  it('deals useful letters more often with a boost, up to a ceiling', () => {
    const useful = VOWELS + COMMON_CONSONANTS;
    expect(share(deal(1.05), useful)).toBeCloseTo(share(deal(1), useful) * 1.05, 2);
    expect(share(deal(10), useful)).toBeCloseTo(MAX_USEFUL_SHARE, 2);
    expect(new Set(deal(10)).size).toBe(ALPHABET.length);
  });

  it('boosts the keyword letters too', () => {
    const before = share(deal(1, 'quiz'), 'QZ');
    const after = share(deal(1.2, 'quiz'), 'QZ');
    expect(after / before).toBeCloseTo(1.2, 1);
    expect(share(deal(1.2), 'QZ')).toBeLessThan(share(deal(1), 'QZ'));
  });
});
