import { describe, expect, it } from 'vitest';
import { COLS, ROWS } from '../src/core/config';
import { apply, createGame, type Game } from '../src/core/game';
import { dealLetter } from '../src/core/letters';
import type { Rotation } from '../src/core/types';

const words = new Set(['at', 'cat', 'cats', 'let', 'letter', 'all', 'fall']);
const newGame = (keywords: string[] = []) =>
  createGame(1, { letters: dealLetter, words, keywords });
const at = (x: number, y: number) => y * COLS + x;
const put = (game: Game, x: number, y: number, letter: string, rotation: Rotation = 0) => {
  game.board[at(x, y)] = { letter, rotation };
};
const across = (game: Game, y: number, text: string) =>
  [...text].forEach((letter, x) => letter !== '.' && put(game, x, y, letter));
const bottom = ROWS - 1;
const left = (game: Game) => game.board.filter(Boolean).length;

// Lands a square at the given place.
const drop = (game: Game, x: number, y: number, letter: string) => {
  game.piece = { cell: { letter, rotation: 0 }, x, y };
  apply(game, 'hardDrop');
};

describe('word scoring', () => {
  it('scores 4 for three letters and doubles for each further letter', () => {
    for (const [text, points] of [['CAT', 4], ['CATS', 8], ['LETTER', 32]] as const) {
      const game = newGame();
      across(game, bottom, text.slice(0, -1));
      drop(game, text.length - 1, bottom, text.at(-1)!);
      expect(game.score).toBe(points);
      expect(left(game)).toBe(0);
    }
  });

  it('ignores a two-letter word', () => {
    const game = newGame();
    across(game, bottom, 'A');
    drop(game, 1, bottom, 'T');
    expect(game.score).toBe(0);
    expect(left(game)).toBe(2);
  });

  it('adds the LETTERFALL bonus, without paying for the words inside', () => {
    for (const [text, points] of [['LETTERFALL', 612]] as const) {
      const game = newGame();
      across(game, bottom, text.slice(0, -1));
      drop(game, COLS - 1, bottom, text.at(-1)!);
      expect(game.score).toBe(points);
      expect(left(game)).toBe(0);
    }
  });

  it('reads nothing leftward or upward', () => {
    const leftward = newGame();
    across(leftward, bottom, 'TA.');
    drop(leftward, 2, bottom, 'C');
    expect(leftward.score).toBe(0);

    const upward = newGame();
    put(upward, 0, bottom, 'C');
    put(upward, 0, bottom - 1, 'A');
    drop(upward, 0, bottom - 2, 'T');
    expect(upward.score).toBe(0);
  });

  it('doubles the points for the keyword', () => {
    const game = newGame();
    game.keyword = 'basketball';
    across(game, bottom, 'BASKETBAL');
    drop(game, COLS - 1, bottom, 'L');
    expect(game.score).toBe(1024);
  });

  it('clears only the letters of the word', () => {
    const game = newGame();
    across(game, bottom, 'CA.QQ');
    drop(game, 2, bottom, 'T');
    expect(left(game)).toBe(2);
  });

  it('keeps a full row that holds no word', () => {
    const game = newGame();
    across(game, bottom, 'QQQQQQQQQ');
    drop(game, COLS - 1, bottom, 'Q');
    expect(left(game)).toBe(COLS);
    expect(game.score).toBe(0);
  });

  it('reads downward and scores crossing words', () => {
    const game = newGame();
    put(game, 0, bottom - 1, 'A');
    put(game, 0, bottom, 'T');
    across(game, bottom - 2, '.AT');
    drop(game, 0, bottom - 2, 'C');
    expect(game.score).toBe(4 + 4);
    expect(left(game)).toBe(0);
  });

  it('takes the longest word, not the most words', () => {
    const game = createGame(1, {
      letters: dealLetter,
      words: new Set(['abcd', 'efgh', 'cdefg']),
      keywords: [],
    });
    across(game, bottom, 'ABCDEFG');
    drop(game, 7, bottom, 'H');
    expect(game.found.map((f) => f.word)).toEqual(['CDEFG']);
  });

});
