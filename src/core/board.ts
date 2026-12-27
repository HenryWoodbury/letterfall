import { COLS, ROWS } from './config';
import { turnsIntoLetter } from './faces';
import type { Board, Cell, Rotation } from './types';

// Turns a square by quarter turns, clockwise when positive. A turned Q is an O from then on.
export function turnCell(cell: Cell, turns: number): void {
  if (cell.letter === 'Q') {
    cell.letter = 'O';
    cell.rotation = 0;
  } else {
    cell.rotation = ((cell.rotation + turns + 4) % 4) as Rotation;
  }
}

// Turns the board a quarter turn clockwise. Only squares that can become another letter
// turn with it; the rest stay as they stand. The board is square.
export function turnBoard(board: Board): void {
  const before = [...board];
  board.fill(null);
  before.forEach((cell, i) => {
    if (!cell) return;
    const x = i % COLS;
    const y = Math.floor(i / COLS);
    if (turnsIntoLetter(cell.letter)) turnCell(cell, 1);
    board[x * COLS + (ROWS - 1 - y)] = cell;
  });
}

// Drops every square to the lowest free place in its column.
export function collapse(board: Board): void {
  for (let x = 0; x < COLS; x++) {
    let write = ROWS - 1;
    for (let y = ROWS - 1; y >= 0; y--) {
      const cell = board[y * COLS + x];
      if (!cell) continue;
      board[y * COLS + x] = null;
      board[write-- * COLS + x] = cell;
    }
  }
}
