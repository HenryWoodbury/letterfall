import { collapse, turnBoard, turnCell } from './board';
import * as C from './config';
import type { LetterSource } from './letters';
import { createRng, type Rng } from './rng';
import type { Board, Cell } from './types';
import { findWords, type Found } from './words';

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
  words: ReadonlySet<string>;
  keywords: readonly string[];
}

export interface Game {
  rules: Rules;
  rng: Rng;
  // Picks entry columns, apart from the letter sequence.
  columnRng: Rng;
  // Lower case; spelling it scores extra, turns the board and brings a longer one.
  keyword: string;
  keywordRng: Rng;
  // Counts board turns.
  boardTurns: number;
  board: Board;
  piece: Piece;
  // Counts spawns.
  pieceId: number;
  next: Cell;
  score: number;
  // Words spelled so far this game.
  wordCount: number;
  // The words cleared by the latest scoring move.
  found: Found[];
  over: boolean;
  fallMs: number;
  lockMs: number;
  lockResets: number;
  lowestY: number;
}

export function createGame(seed: number, rules: Rules): Game {
  const rng = createRng(seed);
  const deal = (): Cell => ({ letter: rules.letters(rng), rotation: 0 });
  const first = deal();
  const game: Game = {
    rules,
    rng,
    keywordRng: createRng(~seed),
    keyword: '',
    boardTurns: 0,
    board: Array<Cell | null>(C.COLS * C.ROWS).fill(null),
    columnRng: createRng(seed ^ 0x5eed),
    piece: { cell: first, x: 0, y: 0 },
    pieceId: 1,
    next: deal(),
    score: 0,
    wordCount: 0,
    found: [],
    over: false,
    fallMs: 0,
    lockMs: 0,
    lockResets: 0,
    lowestY: 0,
  };
  game.keyword = pickKeyword(game, C.FIRST_KEYWORD_LENGTH);
  game.piece.x = entryColumn(game) ?? 0;
  return game;
}

// A keyword of the wanted length, or of the longest length below it, never the current one.
function pickKeyword(game: Game, wanted: number): string {
  const { keywords } = game.rules;
  for (let length = wanted; length >= C.FIRST_KEYWORD_LENGTH; length--) {
    const choices = keywords.filter((w) => w.length === length && w !== game.keyword);
    if (choices.length > 0) return choices[Math.floor(game.keywordRng() * choices.length)]!;
  }
  return game.keyword;
}

// A random column with room at the top, or null when the top row is full.
function entryColumn(game: Game): number | null {
  const open = Array.from({ length: C.COLS }, (_, x) => x).filter((x) => !game.board[x]);
  return open[Math.floor(game.columnRng() * open.length)] ?? null;
}

const boost = (game: Game) => C.WORD_BOOST ** game.wordCount;

// Milliseconds per row for the falling square.
export const gravityMs = (game: Game) => Math.max(C.MIN_GRAVITY_MS, C.GRAVITY_MS / boost(game));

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
  const x = entryColumn(game);
  game.piece = { cell, x: x ?? 0, y: 0 };
  game.pieceId++;
  game.fallMs = 0;
  game.lockMs = 0;
  game.lockResets = 0;
  game.lowestY = 0;
  game.over = x === null;
}

function dealNext(game: Game): void {
  const cell = game.next;
  game.next = { letter: game.rules.letters(game.rng, boost(game), game.keyword), rotation: 0 };
  enter(game, cell);
}

// Clears words until none remain, since each collapse may complete another.
function resolve(game: Game): void {
  const cleared: Found[] = [];
  for (;;) {
    const found = findWords(game.board, game.rules.words, game.keyword);
    if (found.length === 0) break;
    for (const { points, cells } of found) {
      game.score += points;
      for (const i of cells) game.board[i] = null;
    }
    cleared.push(...found);
    game.wordCount += found.length;
    if (found.some((f) => f.word.toLowerCase() === game.keyword)) {
      game.keyword = pickKeyword(game, Math.min(C.COLS, game.keyword.length + 1));
      turnBoard(game.board);
      game.boardTurns++;
    }
    collapse(game.board);
  }
  if (cleared.length > 0) game.found = cleared;
}

function lock(game: Game): void {
  const { x, y, cell } = game.piece;
  game.board[y * C.COLS + x] = cell;
  resolve(game);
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
  turnCell(game.piece.cell, turns);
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
      if (moveDown(game)) game.fallMs = 0;
      return;
    case 'hardDrop':
      game.piece.y = landingY(game);
      return lock(game);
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
  const step = gravityMs(game);
  while (game.fallMs >= step && moveDown(game)) game.fallMs -= step;
}
