import { describe, expect, it } from 'vitest';
import { COLS, ROWS } from '../src/core/config';
import { apply, createGame, type Game } from '../src/core/game';
import { dealLetter } from '../src/core/letters';
import type { Cell, Rotation } from '../src/core/types';

const at = (x: number, y: number) => y * COLS + x;
const bottom = ROWS - 1;
const cell = (letter: string, rotation: Rotation = 0): Cell => ({ letter, rotation });
const newGame = () =>
  createGame(1, { letters: dealLetter, words: new Set(['cat']), keywords: ['dog'] });
const left = (game: Game) => game.board.filter(Boolean).length;
const drop = (game: Game, x: number, y: number, landing: Cell) => {
  game.piece = { cell: landing, x, y };
  apply(game, 'hardDrop');
};

describe('doubled unusable squares', () => {
  it.each([
    ['two 3s from different letters', cell('M', 3), cell('E', 2)],
    ['two 7s', cell('L', 2), cell('L', 2)],
    ['a turned A and a turned V', cell('A', 1), cell('V', 3)],
    ['two turned Js, turned differently', cell('J', 1), cell('J', 2)],
  ])('removes %s, scoring nothing', (_, first, second) => {
    const game = newGame();
    game.board[at(0, bottom)] = first;
    drop(game, 1, bottom, second);
    expect(left(game)).toBe(0);
    expect(game.score).toBe(0);
  });

  it('removes a stacked pair', () => {
    const game = newGame();
    game.board[at(0, bottom)] = cell('J', 1);
    drop(game, 0, bottom - 1, cell('J', 1));
    expect(left(game)).toBe(0);
  });

  it('removes a pair at opposite ends of the board', () => {
    const game = newGame();
    game.board[at(0, bottom)] = cell('K', 1);
    game.board[at(1, bottom)] = cell('B');
    drop(game, COLS - 1, 0, cell('K', 2));
    expect(left(game)).toBe(1);
  });

  it('removes every match when there are three', () => {
    const game = newGame();
    game.board[at(0, bottom)] = cell('J', 1);
    game.board[at(9, bottom)] = cell('J', 2);
    drop(game, 4, bottom, cell('J', 3));
    expect(left(game)).toBe(0);
  });

  it.each([
    ['upright twins', cell('J'), cell('J')],
    ['different turned letters', cell('J', 1), cell('T', 1)],
    ['a turned J beside an upright one', cell('J', 1), cell('J')],
  ])('keeps %s', (_, first, second) => {
    const game = newGame();
    game.board[at(0, bottom)] = first;
    drop(game, 1, bottom, second);
    expect(left(game)).toBe(2);
  });

  it('lets squares above fall and spell a word', () => {
    const game = newGame();
    game.board[at(0, bottom)] = cell('C');
    game.board[at(1, bottom)] = cell('J', 1);
    game.board[at(1, bottom - 1)] = cell('J', 1);
    game.board[at(1, bottom - 2)] = cell('A');
    drop(game, 2, bottom, cell('T'));
    expect(game.score).toBe(4);
    expect(left(game)).toBe(0);
  });

  it('removes a pair made by a board turn', () => {
    const game = createGame(1, { letters: dealLetter, words: new Set(), keywords: ['cat'] });
    game.board[at(8, bottom)] = cell('V');
    game.board[at(9, bottom)] = cell('V');
    game.board[at(0, bottom)] = cell('C');
    game.board[at(1, bottom)] = cell('A');
    drop(game, 2, bottom, cell('T'));
    expect(game.boardTurns).toBe(1);
    expect(left(game)).toBe(0);
  });
});
