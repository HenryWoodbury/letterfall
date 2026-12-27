import { describe, expect, it } from 'vitest';
import { COLS, FIRST_KEYWORD_LENGTH, MIN_WORD_LENGTH } from '../src/core/config';
import { english, englishKeywords } from '../src/dictionaries/english';

describe('english word lists', () => {
  it('holds only words that fit the board', () => {
    const fits = new RegExp(`^[a-z]{${MIN_WORD_LENGTH},${COLS}}$`);
    expect([...english].filter((word) => !fits.test(word))).toEqual([]);
  });

  it('draws every keyword from the dictionary', () => {
    expect(englishKeywords.filter((word) => !english.has(word))).toEqual([]);
  });

  it('has keywords of every length the game asks for', () => {
    const lengths = new Set(englishKeywords.map((word) => word.length));
    for (let n = FIRST_KEYWORD_LENGTH; n <= COLS; n++) expect(lengths).toContain(n);
  });
});
