import { COLS, ROWS } from './config';
import { isUsable, readingAt, turnsIntoLetter } from './faces';
import type { Board, Cell, Rotation } from './types';

// Board positions count along each row, top row first.
export const indexAt = (x: number, y: number) => y * COLS + x;
export const columnOf = (i: number) => i % COLS;
export const rowOf = (i: number) => Math.floor(i / COLS);

// Turns a square by quarter turns, clockwise when positive. A turned Q stays an O.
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
    (sum, cell, i) => (cell ? sum + (columnOf(i) < COLS / 2 ? -1 : 1) : sum),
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
    const x = columnOf(i);
    const y = rowOf(i);
    if (turnsIntoLetter(cell.letter)) turnCell(cell, spin);
    const to = spin === 1 ? indexAt(ROWS - 1 - y, x) : indexAt(y, COLS - 1 - x);
    board[to] = cell;
  });
}

// Turned askew, these look too alike to tell apart, so they match each other.
const LOOKALIKES: Record<string, string> = { A: 'V' };

// Unusable squares with a match anywhere: the same number, or the same turned letter.
export function findDoubles(board: Board): number[] {
  const kinds = new Map<string, number[]>();
  board.forEach((cell, i) => {
    if (!cell || isUsable(cell)) return;
    const kind = readingAt(cell) ?? LOOKALIKES[cell.letter] ?? cell.letter;
    const matches = kinds.get(kind);
    if (matches) matches.push(i);
    else kinds.set(kind, [i]);
  });
  return [...kinds.values()].filter((matches) => matches.length > 1).flat();
}

// The row each square falls to, by board index; empty places have none.
export function landingRows(board: Board): number[] {
  const rows: number[] = [];
  for (let x = 0; x < COLS; x++) {
    let free = ROWS - 1;
    for (let y = ROWS - 1; y >= 0; y--) {
      if (board[indexAt(x, y)]) rows[indexAt(x, y)] = free--;
    }
  }
  return rows;
}

// Drops every square to the lowest free place in its column.
export function collapse(board: Board): void {
  const rows = landingRows(board);
  // Bottom up, so each destination is already vacated.
  for (let i = board.length - 1; i >= 0; i--) {
    const cell = board[i];
    if (!cell) continue;
    board[i] = null;
    board[indexAt(columnOf(i), rows[i]!)] = cell;
  }
}
