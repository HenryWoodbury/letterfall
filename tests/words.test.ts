import { describe, expect, it } from 'vitest';
import { across, bottom, drop, newGame, occupied, put, spell } from './helpers';

const playing = (words = ['at', 'cat', 'cats', 'let', 'letter', 'dog']) => newGame({ words });
const spelled = (game: ReturnType<typeof playing>) => game.found.map((f) => f.word);

describe('word scoring', () => {
  it.each([
    ['cat', 4],
    ['cats', 8],
    ['letter', 32],
  ])('clears %s for %i points', (word, points) => {
    const game = playing();
    spell(game, word);
    expect(game.score).toBe(points);
    expect(occupied(game)).toBe(0);
  });

  it('ignores a two-letter word', () => {
    const game = playing();
    spell(game, 'at');
    expect(game.score).toBe(0);
    expect(occupied(game)).toBe(2);
  });

  it('adds the LETTERFALL bonus, without paying for the words inside', () => {
    const game = playing();
    spell(game, 'letterfall');
    expect(game.score).toBe(612);
    expect(occupied(game)).toBe(0);
  });

  it('reads nothing leftward', () => {
    const game = playing();
    across(game, bottom, 'TA.');
    drop(game, 2, bottom, 'C');
    expect(game.score).toBe(0);
  });

  it('reads nothing upward', () => {
    const game = playing();
    put(game, 0, bottom, 'C');
    put(game, 0, bottom - 1, 'A');
    drop(game, 0, bottom - 2, 'T');
    expect(game.score).toBe(0);
  });

  it('reads downward and scores crossing words', () => {
    const game = playing();
    put(game, 0, bottom - 1, 'A');
    put(game, 0, bottom, 'T');
    across(game, bottom - 2, '.AT');
    drop(game, 0, bottom - 2, 'C');
    expect(game.score).toBe(4 + 4);
    expect(occupied(game)).toBe(0);
  });

  it('clears only the letters of the word', () => {
    const game = playing();
    across(game, bottom, 'CA.QQ');
    drop(game, 2, bottom, 'T');
    expect(occupied(game)).toBe(2);
  });

  it('takes the longest word, not the most words', () => {
    const game = playing(['abcd', 'efgh', 'cdefg']);
    spell(game, 'abcdefgh');
    expect(spelled(game)).toEqual(['CDEFG']);
  });

  it('then takes the longest word left beside it, never one inside it', () => {
    const game = playing();
    spell(game, 'catletter');
    expect(spelled(game)).toEqual(['CAT', 'LETTER']);
    expect(occupied(game)).toBe(0);
  });

  it('scores a word completed by the fall from an earlier one', () => {
    const game = playing();
    put(game, 0, bottom - 1, 'D');
    put(game, 1, bottom - 2, 'O');
    put(game, 2, bottom - 1, 'G');
    spell(game, 'cat');
    expect(spelled(game)).toEqual(['CAT', 'DOG']);
    expect(game.score).toBe(8);
  });
});
