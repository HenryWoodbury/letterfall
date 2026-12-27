import { describe, expect, it } from 'vitest';
import { heavierSide, turnBoard } from '../src/core/board';
import { COLS, ROWS } from '../src/core/config';
import { readingAt } from '../src/core/faces';
import { apply, createGame, type Game } from '../src/core/game';
import { dealLetter } from '../src/core/letters';
import type { Board } from '../src/core/types';

const at = (x: number, y: number) => y * COLS + x;
const bottom = ROWS - 1;
const newGame = (keywords = ['cat', 'fish', 'horse']) =>
  createGame(1, { letters: dealLetter, words: new Set(['dog', 'cats', 'scat', 'coat']), keywords });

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

  it.each(['cats', 'scat'])('counts %s, which contains the keyword', (word) => {
    const game = newGame();
    spell(game, word);
    expect(game.score).toBe(16);
    expect(game.boardTurns).toBe(1);
    expect(game.keyword).toBe('fish');
  });

  it('does not count a word with the keyword letters split apart', () => {
    const game = newGame();
    spell(game, 'coat');
    expect(game.score).toBe(8);
    expect(game.boardTurns).toBe(0);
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

  it('leaves no gap under any square after a turn', () => {
    const game = newGame();
    game.board[at(5, bottom)] = { letter: 'T', rotation: 0 };
    spell(game, 'cat');
    expect(game.lastTurn?.turned[at(0, 5)]).toEqual({ letter: 'T', rotation: 0 });
    expect(game.board[at(0, 5)]).toBeNull();
    expect(game.board[at(0, bottom)]).toEqual({ letter: 'T', rotation: 0 });
  });

  it('turns only the squares that can become another letter', () => {
    const letters = [...'MWNZVAELTSO'];
    const board: Board = Array(COLS * ROWS).fill(null);
    letters.forEach((letter, x) => {
      if (x < COLS) board[at(x, 0)] = { letter, rotation: 0 };
    });
    turnBoard(board, 1);
    const rotations = letters.slice(0, COLS).map((_, y) => board[at(COLS - 1, y)]?.rotation);
    expect(rotations).toEqual([1, 1, 1, 1, 1, 1, 1, 0, 0, 0]);
  });

  it('moves the top left corner to the top right', () => {
    const board: Board = Array(COLS * ROWS).fill(null);
    board[at(0, 0)] = { letter: 'N', rotation: 0 };
    turnBoard(board, 1);
    expect(board[at(COLS - 1, 0)]).toEqual({ letter: 'N', rotation: 1 });
  });

  it('moves the top left corner to the bottom left counterclockwise', () => {
    const board: Board = Array(COLS * ROWS).fill(null);
    board[at(0, 0)] = { letter: 'N', rotation: 0 };
    turnBoard(board, -1);
    expect(board[at(0, bottom)]).toEqual({ letter: 'N', rotation: 3 });
  });

  it('turns counterclockwise when the left half is heavier', () => {
    const game = newGame();
    ['M', 'E', 'W'].forEach((letter, x) => {
      game.board[at(x, bottom - 1)] = { letter, rotation: 0 };
    });
    spell(game, 'cat');
    expect(game.lastTurn?.spin).toBe(-1);
    const read = [0, 1, 2].map((i) => readingAt(game.board[at(bottom - 1, bottom - i)]!));
    expect(read).toEqual(['3', 'M', 'E']);
  });

  it('turns clockwise when the right half is heavier', () => {
    const game = newGame();
    game.board[at(9, bottom)] = { letter: 'T', rotation: 0 };
    spell(game, 'cat');
    expect(game.lastTurn?.spin).toBe(1);
  });

  it('weighs only the squares left after the keyword clears', () => {
    const game = newGame();
    game.board[at(9, bottom)] = { letter: 'T', rotation: 0 };
    expect(heavierSide(game.board)).toBe(1);
    // CAT lands in the left half and outnumbers the single square on the right.
    spell(game, 'cat');
    expect(game.lastTurn?.spin).toBe(1);
  });

  it('flips a repeatable coin when the halves weigh the same', () => {
    const spinFor = (seed: number) => {
      const game = createGame(seed, { letters: dealLetter, words: new Set(), keywords: ['cat'] });
      spell(game, 'cat');
      return game.lastTurn?.spin;
    };
    const seeds = Array.from({ length: 50 }, (_, i) => i + 1);
    expect(seeds.map(spinFor)).toEqual(seeds.map(spinFor));
    expect(new Set(seeds.map(spinFor))).toEqual(new Set([1, -1]));
  });
});
