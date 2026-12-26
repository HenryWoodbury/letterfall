import { COLS, ROWS } from './config';
import { readingAt } from './faces';
import type { Board } from './types';

export interface Clear {
  cells: number[];
  lines: number;
}

export type ClearRule = (board: Board) => Clear;

// A row clears when every square in it is filled and reads as something.
export const fullRows: ClearRule = (board) => {
  const cells: number[] = [];
  for (let y = 0; y < ROWS; y++) {
    const row = Array.from({ length: COLS }, (_, x) => y * COLS + x);
    if (row.every((i) => board[i] && readingAt(board[i]))) cells.push(...row);
  }
  return { cells, lines: cells.length / COLS };
};

// Drops every cell to the lowest free place in its column.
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
