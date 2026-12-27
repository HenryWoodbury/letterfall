import { indexAt } from '../src/core/board';
import { ROWS } from '../src/core/config';
import { apply, createGame, type Game } from '../src/core/game';
import { dealLetter } from '../src/core/letters';
import type { Cell, Rotation } from '../src/core/types';

export const bottom = ROWS - 1;

export const newGame = ({ seed = 1, words = [] as string[], keywords = [] as string[] } = {}) =>
  createGame(seed, { letters: dealLetter, words: new Set(words), keywords });

export const cell = (letter: string, rotation: Rotation = 0): Cell => ({ letter, rotation });

export const put = (game: Game, x: number, y: number, letter: string, rotation: Rotation = 0) => {
  game.board[indexAt(x, y)] = cell(letter, rotation);
};

export const squareAt = (game: Game, x: number, y: number) => game.board[indexAt(x, y)];

export const occupied = (game: Game) => game.board.filter(Boolean).length;

// Writes letters along a row from the left edge; '.' leaves a place empty.
export const across = (game: Game, y: number, text: string) =>
  [...text].forEach((letter, x) => letter !== '.' && put(game, x, y, letter));

// Lands a square at the given place.
export const drop = (game: Game, x: number, y: number, letter: string, turn: Rotation = 0) => {
  game.piece = { cell: cell(letter, turn), x, y };
  apply(game, 'hardDrop');
};

// Spells a word along the bottom row, landing its last letter.
export const spell = (game: Game, word: string) => {
  const text = word.toUpperCase();
  across(game, bottom, text.slice(0, -1));
  drop(game, text.length - 1, bottom, text.at(-1)!);
};
