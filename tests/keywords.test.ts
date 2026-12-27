import { describe, expect, it } from 'vitest';
import { indexAt } from '../src/core/board';
import { readingAt } from '../src/core/faces';
import { bottom, cell, newGame, occupied, put, spell, squareAt } from './helpers';

const playing = ({ seed = 1, keywords = ['cat', 'fish', 'horse'] } = {}) =>
  newGame({ seed, words: ['dog', 'cats', 'scat', 'coat'], keywords });

describe('keywords', () => {
  it('starts at three letters and grows by one per hit', () => {
    const game = playing();
    expect(game.keyword).toBe('cat');
    spell(game, 'cat');
    expect(game.keyword).toBe('fish');
    spell(game, 'fish');
    expect(game.keyword).toBe('horse');
  });

  it('keeps dealing new ten-letter keywords at the top length', () => {
    const game = playing({ keywords: ['abcdefghij', 'klmnopqrst'] });
    game.keyword = 'abcdefghij';
    spell(game, 'abcdefghij');
    expect(game.keyword).toBe('klmnopqrst');
  });

  it.each(['cats', 'scat'])('counts %s, which contains the keyword, at double', (word) => {
    const game = playing();
    spell(game, word);
    expect(game.score).toBe(16);
    expect(game.lastTurn).not.toBeNull();
    expect(game.keyword).toBe('fish');
  });

  it.each([
    ['dog', 4],
    ['coat', 8],
  ])('scores %s without counting it as the keyword', (word, points) => {
    const game = playing();
    spell(game, word);
    expect(game.score).toBe(points);
    expect(game.lastTurn).toBeNull();
    expect(game.keyword).toBe('cat');
  });

  it('turns the leftover squares with the board, then lets them fall', () => {
    const game = playing();
    put(game, 5, bottom, 'T');
    spell(game, 'cat');
    // The turn is recorded before gravity, for the animation to show the fall.
    expect(game.lastTurn?.turned[indexAt(0, 5)]).toEqual(cell('T'));
    expect(squareAt(game, 0, 5)).toBeNull();
    expect(squareAt(game, 0, bottom)).toEqual(cell('T'));
    expect(occupied(game)).toBe(1);
  });

  it('turns counterclockwise when the left half is heavier', () => {
    const game = playing();
    ['M', 'E', 'W'].forEach((letter, x) => put(game, x, bottom - 1, letter));
    spell(game, 'cat');
    expect(game.lastTurn?.spin).toBe(-1);
    const read = [0, 1, 2].map((i) => readingAt(squareAt(game, bottom - 1, bottom - i)!));
    expect(read).toEqual(['3', 'M', 'E']);
  });

  it('weighs only the squares left after the keyword clears', () => {
    const game = playing();
    // CAT lands in the left half and outnumbers the single square on the right.
    put(game, 9, bottom, 'T');
    spell(game, 'cat');
    expect(game.lastTurn?.spin).toBe(1);
  });

  it('flips a repeatable coin when the halves weigh the same', () => {
    const spinFor = (seed: number) => {
      const game = playing({ seed, keywords: ['cat'] });
      spell(game, 'cat');
      return game.lastTurn?.spin;
    };
    const seeds = Array.from({ length: 50 }, (_, i) => i + 1);
    expect(seeds.map(spinFor)).toEqual(seeds.map(spinFor));
    expect(new Set(seeds.map(spinFor))).toEqual(new Set([1, -1]));
  });
});
