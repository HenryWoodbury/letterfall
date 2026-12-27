import { describe, expect, it } from 'vitest';
import { collapse, heavierSide, indexAt, turnBoard } from '../src/core/board';
import { COLS, ROWS } from '../src/core/config';
import type { Board } from '../src/core/types';
import { bottom, cell } from './helpers';

const empty = (): Board => Array(COLS * ROWS).fill(null);

describe('board', () => {
  it.each([
    ['clockwise to the top right', 1, indexAt(COLS - 1, 0), 1],
    ['counterclockwise to the bottom left', -1, indexAt(0, bottom), 3],
  ] as const)('takes the top left corner %s', (_, spin, to, rotation) => {
    const board = empty();
    board[indexAt(0, 0)] = cell('N');
    turnBoard(board, spin);
    expect(board[to]).toEqual(cell('N', rotation));
  });

  it('moves every square on a turn but leans only those that can change letter', () => {
    const board = empty();
    board[indexAt(0, 0)] = cell('M');
    board[indexAt(1, 0)] = cell('T');
    board[indexAt(2, 0)] = cell('Q');
    turnBoard(board, 1);
    expect(board[indexAt(COLS - 1, 0)]).toEqual(cell('M', 1));
    expect(board[indexAt(COLS - 1, 1)]).toEqual(cell('T'));
    expect(board[indexAt(COLS - 1, 2)]).toEqual(cell('O'));
  });

  it('drops each column to the bottom, keeping its order', () => {
    const board = empty();
    board[indexAt(0, 2)] = cell('A');
    board[indexAt(0, 5)] = cell('B');
    board[indexAt(3, 0)] = cell('C');
    collapse(board);
    const places = board.flatMap((c, i) => (c ? [[c.letter, i]] : []));
    expect(places).toEqual([
      ['A', indexAt(0, bottom - 1)],
      ['B', indexAt(0, bottom)],
      ['C', indexAt(3, bottom)],
    ]);
  });

  it.each([
    ['neither side of an empty board', [], 0],
    ['the left', [0], -1],
    ['the right', [COLS - 1], 1],
    ['neither side across the middle', [COLS / 2 - 1, COLS / 2], 0],
    ['the side with more squares, not the farther one', [0, COLS / 2, COLS / 2 + 1], 1],
  ])('weighs %s as heavier', (_, columns, expected) => {
    const board = empty();
    for (const x of columns) board[indexAt(x, bottom)] = cell('T');
    expect(heavierSide(board)).toBe(expected);
  });
});
