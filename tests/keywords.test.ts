import { describe, expect, it } from 'vitest';
import { turnBoard } from '../src/core/board';
import { COLS, ROWS } from '../src/core/config';
import { apply, createGame, type Game } from '../src/core/game';
import { dealLetter } from '../src/core/letters';
import type { Board } from '../src/core/types';

const at = (x: number, y: number) => y * COLS + x;
const bottom = ROWS - 1;
const newGame = (keywords = ['cat', 'fish', 'horse']) =>
  createGame(1, { letters: dealLetter, words: new Set(['dog']), keywords });

// Spells a word along the bottom row, landing its last letter.
const spell = (game: Game, word: string) => {
  const text = word.toUpperCase();
  [...text.slice(0, -1)].forEach((letter, x) => {
    game.board[at(x, bottom)] = { letter, rotation: 0 };
  });
  game.piece = { cell: { letter: text.at(-1)!, rotation: 0 }, x: text.length - 1, y: bottom };
  apply(game, 'hardDrop');
};

describe('keywords', () => {
  it('starts at three letters and grows by one per hit', () => {
    const game = newGame();
    expect(game.keyword).toBe('cat');
    spell(game, 'cat');
    expect(game.keyword).toBe('fish');
    spell(game, 'fish');
    expect(game.keyword).toBe('horse');
    expect(game.boardTurns).toBe(2);
  });

  it('keeps dealing new ten-letter keywords at the top length', () => {
    const game = newGame(['abcdefghij', 'klmnopqrst']);
    const first = 'abcdefghij';
    game.keyword = first;
    spell(game, first);
    expect(game.keyword).toHaveLength(10);
    expect(game.keyword).not.toBe(first);
  });

  it('does not turn the board for another word', () => {
    const game = newGame();
    spell(game, 'dog');
    expect(game.boardTurns).toBe(0);
    expect(game.keyword).toBe('cat');
  });

  it('moves leftover squares with the board and lets them fall', () => {
    const game = newGame();
    game.board[at(9, bottom)] = { letter: 'T', rotation: 0 };
    game.board[at(8, bottom)] = { letter: 'Q', rotation: 0 };
    spell(game, 'cat');
    // The bottom row becomes the left column, its right end lowest.
    expect(game.board[at(0, bottom)]).toEqual({ letter: 'T', rotation: 0 });
    expect(game.board[at(0, bottom - 1)]).toEqual({ letter: 'O', rotation: 0 });
    expect(game.board.filter(Boolean)).toHaveLength(2);
  });

  it('turns only the squares that can become another letter', () => {
    const letters = [...'MWNZVAELTSO'];
    const board: Board = Array(COLS * ROWS).fill(null);
    letters.forEach((letter, x) => {
      if (x < COLS) board[at(x, 0)] = { letter, rotation: 0 };
    });
    turnBoard(board);
    const rotations = letters.slice(0, COLS).map((_, y) => board[at(COLS - 1, y)]?.rotation);
    expect(rotations).toEqual([1, 1, 1, 1, 1, 1, 0, 0, 0, 0]);
  });

  it('moves the top left corner to the top right', () => {
    const board: Board = Array(COLS * ROWS).fill(null);
    board[at(0, 0)] = { letter: 'N', rotation: 0 };
    turnBoard(board);
    expect(board[at(COLS - 1, 0)]).toEqual({ letter: 'N', rotation: 1 });
  });
});
