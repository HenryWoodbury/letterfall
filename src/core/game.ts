import { collapse, fullRows, type ClearRule } from './clears';
import * as C from './config';
import { uniformLetters, type LetterSource } from './letters';
import { createRng, type Rng } from './rng';
import type { Board, Cell, Rotation } from './types';

export type Action =
  | 'left'
  | 'right'
  | 'softDrop'
  | 'hardDrop'
  | 'rotateCw'
  | 'rotateCcw';

export interface Piece {
  cell: Cell;
  x: number;
  y: number;
}

export interface Rules {
  letters: LetterSource;
  clear: ClearRule;
}

export interface Game {
  rules: Rules;
  rng: Rng;
  board: Board;
  piece: Piece;
  // Counts spawns, so input can tell one falling square from the next.
  pieceId: number;
  next: Cell;
  score: number;
  lines: number;
  level: number;
  over: boolean;
  fallMs: number;
  lockMs: number;
  lockResets: number;
  lowestY: number;
}

export function createGame(
  seed: number,
  rules: Rules = { letters: uniformLetters, clear: fullRows },
): Game {
  const rng = createRng(seed);
  const deal = (): Cell => ({ letter: rules.letters(rng), rotation: 0 });
  const first = deal();
  return {
    rules,
    rng,
    board: Array<Cell | null>(C.COLS * C.ROWS).fill(null),
    piece: { cell: first, x: C.SPAWN_X, y: 0 },
    pieceId: 1,
    next: deal(),
    score: 0,
    lines: 0,
    level: 1,
    over: false,
    fallMs: 0,
    lockMs: 0,
    lockResets: 0,
    lowestY: 0,
  };
}

export function gravityMs(level: number): number {
  return Math.max(C.MIN_GRAVITY_MS, C.START_GRAVITY_MS * C.GRAVITY_FACTOR ** (level - 1));
}

function isFree(game: Game, x: number, y: number): boolean {
  return x >= 0 && x < C.COLS && y >= 0 && y < C.ROWS && !game.board[y * C.COLS + x];
}

function isGrounded(game: Game): boolean {
  return !isFree(game, game.piece.x, game.piece.y + 1);
}

// The row where the falling square would land.
export function landingY(game: Game): number {
  let { y } = game.piece;
  while (isFree(game, game.piece.x, y + 1)) y++;
  return y;
}

function enter(game: Game, cell: Cell): void {
  game.piece = { cell, x: C.SPAWN_X, y: 0 };
  game.pieceId++;
  game.fallMs = 0;
  game.lockMs = 0;
  game.lockResets = 0;
  game.lowestY = 0;
  game.over = !isFree(game, C.SPAWN_X, 0);
}

function dealNext(game: Game): void {
  const cell = game.next;
  game.next = { letter: game.rules.letters(game.rng), rotation: 0 };
  enter(game, cell);
}

function lock(game: Game): void {
  const { x, y, cell } = game.piece;
  game.board[y * C.COLS + x] = cell;
  // Repeats so that a rule can chain: each collapse may complete a new match.
  for (;;) {
    const { cells, lines } = game.rules.clear(game.board);
    if (cells.length === 0) break;
    for (const i of cells) game.board[i] = null;
    collapse(game.board);
    game.score += lines * C.POINTS_PER_LINE * game.level;
    game.lines += lines;
    game.level = 1 + Math.floor(game.lines / C.LINES_PER_LEVEL);
  }
  dealNext(game);
}

function moveDown(game: Game): boolean {
  if (isGrounded(game)) return false;
  game.piece.y++;
  if (game.piece.y > game.lowestY) {
    game.lowestY = game.piece.y;
    game.lockMs = 0;
    game.lockResets = 0;
  }
  return true;
}

// A successful move or turn restarts the lock delay, a limited number of times.
function resetLock(game: Game): void {
  if (game.lockMs === 0 || game.lockResets >= C.MAX_LOCK_RESETS) return;
  game.lockMs = 0;
  game.lockResets++;
}

function shift(game: Game, dx: number): void {
  if (!isFree(game, game.piece.x + dx, game.piece.y)) return;
  game.piece.x += dx;
  resetLock(game);
}

function rotate(game: Game, turns: number): void {
  const { cell } = game.piece;
  cell.rotation = ((cell.rotation + turns + 4) % 4) as Rotation;
  resetLock(game);
}

export function apply(game: Game, action: Action): void {
  if (game.over) return;
  switch (action) {
    case 'left':
      return shift(game, -1);
    case 'right':
      return shift(game, 1);
    case 'rotateCw':
      return rotate(game, 1);
    case 'rotateCcw':
      return rotate(game, -1);
    case 'softDrop':
      if (moveDown(game)) {
        game.score += C.POINTS_SOFT_ROW;
        game.fallMs = 0;
      }
      return;
    case 'hardDrop': {
      const y = landingY(game);
      game.score += (y - game.piece.y) * C.POINTS_HARD_ROW;
      game.piece.y = y;
      return lock(game);
    }
  }
}

export function tick(game: Game, dt: number): void {
  if (game.over) return;
  if (isGrounded(game)) {
    game.lockMs += dt;
    if (game.lockMs >= C.LOCK_DELAY_MS) lock(game);
    return;
  }
  game.fallMs += dt;
  const step = gravityMs(game.level);
  while (game.fallMs >= step && moveDown(game)) game.fallMs -= step;
}
