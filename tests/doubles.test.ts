import { describe, expect, it } from 'vitest';
import { COLS } from '../src/core/config';
import type { Cell } from '../src/core/types';
import { bottom, cell, drop, newGame, occupied, put, spell } from './helpers';

// Lands the second square beside the first.
const land = (first: Cell, second: Cell) => {
  const game = newGame();
  put(game, 0, bottom, first.letter, first.rotation);
  drop(game, 1, bottom, second.letter, second.rotation);
  return game;
};

describe('doubled unusable squares', () => {
  it.each([
    ['two 3s from different letters', cell('M', 3), cell('E', 2)],
    ['two 7s', cell('L', 2), cell('L', 2)],
    ['a turned A and a turned V', cell('A', 1), cell('V', 3)],
    ['two turned Js, turned differently', cell('J', 1), cell('J', 2)],
  ])('removes %s, scoring nothing', (_, first, second) => {
    const game = land(first, second);
    expect(occupied(game)).toBe(0);
    expect(game.score).toBe(0);
  });

  it.each([
    ['upright twins', cell('J'), cell('J')],
    ['different turned letters', cell('J', 1), cell('T', 1)],
    ['a turned J and an upright one', cell('J', 1), cell('J')],
  ])('keeps %s', (_, first, second) => {
    expect(occupied(land(first, second))).toBe(2);
  });

  it('removes a pair at opposite ends of the board', () => {
    const game = newGame();
    put(game, 0, bottom, 'K', 1);
    put(game, 1, bottom, 'B');
    drop(game, COLS - 1, 0, 'K', 2);
    expect(occupied(game)).toBe(1);
  });

  it('removes every match when there are three', () => {
    const game = newGame();
    put(game, 0, bottom, 'J', 1);
    put(game, 9, bottom, 'J', 2);
    drop(game, 4, bottom, 'J', 3);
    expect(occupied(game)).toBe(0);
  });

  it('lets squares above fall and spell a word', () => {
    const game = newGame({ words: ['cat'] });
    put(game, 0, bottom, 'C');
    put(game, 1, bottom, 'J', 1);
    put(game, 1, bottom - 1, 'J', 1);
    put(game, 1, bottom - 2, 'A');
    drop(game, 2, bottom, 'T');
    expect(game.score).toBe(4);
    expect(occupied(game)).toBe(0);
  });

  it('removes a pair made by a board turn', () => {
    const game = newGame({ keywords: ['cat'] });
    put(game, 8, bottom, 'V');
    put(game, 9, bottom, 'V');
    spell(game, 'cat');
    expect(game.lastTurn).not.toBeNull();
    expect(occupied(game)).toBe(0);
  });
});
