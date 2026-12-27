import { COLS, ROWS } from './config';
import { isUsable, readingAt, turnsIntoLetter } from './faces';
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

// Quarter turns: 1 is clockwise, -1 counterclockwise.
export type Spin = 1 | -1;

// Which half holds more squares: 1 for the right, -1 for the left, 0 when even.
export function heavierSide(board: Board): Spin | 0 {
  const balance = board.reduce(
    (sum, cell, i) => (cell ? sum + (i % COLS < COLS / 2 ? -1 : 1) : sum),
    0,
  );
  return Math.sign(balance) as Spin | 0;
}

// Turns the board a quarter turn. Only squares that can become another letter turn with
// it; the rest stay as they stand. The board is square.
export function turnBoard(board: Board, spin: Spin): void {
  const before = [...board];
  board.fill(null);
  before.forEach((cell, i) => {
    if (!cell) return;
    const x = i % COLS;
    const y = Math.floor(i / COLS);
    if (turnsIntoLetter(cell.letter)) turnCell(cell, spin);
    const to = spin === 1 ? x * COLS + (ROWS - 1 - y) : (COLS - 1 - x) * COLS + y;
    board[to] = cell;
  });
}

// Turned askew, these look too alike to tell apart, so they match each other.
const LOOKALIKES: Record<string, string> = { A: 'V' };

// Unusable squares with a match anywhere: the same number, or the same letter turned askew.
export function findDoubles(board: Board): number[] {
  const kinds = new Map<string, number[]>();
  board.forEach((cell, i) => {
    if (!cell || isUsable(cell)) return;
    const kind = readingAt(cell) ?? LOOKALIKES[cell.letter] ?? cell.letter;
    kinds.set(kind, [...(kinds.get(kind) ?? []), i]);
  });
  return [...kinds.values()].filter((matches) => matches.length > 1).flat();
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
