import { collapse, findDoubles, heavierSide, turnBoard, turnCell, type Spin } from './board';
import * as C from './config';
import { REPEAT_WINDOW, type LetterSource } from './letters';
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

// The board on either side of a quarter turn, before the squares fall into place.
export interface BoardTurn {
  before: Board;
  turned: Board;
  spin: Spin;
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
  lastTurn: BoardTurn | null;
  // Settles which way the board turns when both halves weigh the same.
  turnRng: Rng;
  // The latest letters dealt, newest last.
  recent: string;
  board: Board;
  piece: Piece;
  // Counts spawns.
  pieceId: number;
  next: Cell;
  score: number;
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
  const keywordRng = createRng(~seed);
  // The keyword comes first, since it decides which letters may repeat.
  const keyword = pickKeyword(rules, keywordRng, C.FIRST_KEYWORD_LENGTH, '');
  const dealer = { rules, rng, keyword, recent: '' };
  const first = deal(dealer, []);
  const game: Game = {
    ...dealer,
    columnRng: createRng(seed ^ 0x5eed),
    piece: { cell: first, x: 0, y: 0 },
    next: deal(dealer, [first]),
    keywordRng,
    boardTurns: 0,
    lastTurn: null,
    turnRng: createRng(seed ^ 0x7a11),
    board: Array<Cell | null>(C.COLS * C.ROWS).fill(null),
    pieceId: 1,
    score: 0,
    found: [],
    over: false,
    fallMs: 0,
    lockMs: 0,
    lockResets: 0,
    lowestY: 0,
  };
  game.recent = dealer.recent;
  game.piece.x = entryColumn(game) ?? 0;
  return game;
}

function deal(
  dealer: Pick<Game, 'rules' | 'rng' | 'keyword' | 'recent'>,
  inPlay: (Cell | null)[],
): Cell {
  const held = inPlay.map((cell) => cell?.letter ?? '').join('');
  const letter = dealer.rules.letters(dealer.rng, dealer.recent, dealer.keyword, held);
  dealer.recent = (dealer.recent + letter).slice(-(REPEAT_WINDOW - 1));
  return { letter, rotation: 0 };
}

// A keyword of the wanted length, or of the longest length below it, never the current one.
function pickKeyword(rules: Rules, rng: Rng, wanted: number, current: string): string {
  const { keywords } = rules;
  for (let length = wanted; length >= C.FIRST_KEYWORD_LENGTH; length--) {
    const choices = keywords.filter((w) => w.length === length && w !== current);
    if (choices.length > 0) return choices[Math.floor(rng() * choices.length)]!;
  }
  return current;
}

// A random column with room at the top, or null when the top row is full.
function entryColumn(game: Game): number | null {
  const open = Array.from({ length: C.COLS }, (_, x) => x).filter((x) => !game.board[x]);
  return open[Math.floor(game.columnRng() * open.length)] ?? null;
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
  game.next = deal(game, [...game.board, cell]);
  enter(game, cell);
}

const copy = (board: Board): Board => board.map((cell) => cell && { ...cell });

// Clears words and doubles until none remain, since each collapse may make another.
function resolve(game: Game): void {
  const cleared: Found[] = [];
  for (;;) {
    const found = findWords(game.board, game.rules.words, game.keyword);
    const doubles = findDoubles(game.board);
    if (found.length === 0 && doubles.length === 0) break;
    for (const i of doubles) game.board[i] = null;
    for (const { points, cells } of found) {
      game.score += points;
      for (const i of cells) game.board[i] = null;
    }
    cleared.push(...found);
    if (found.some((f) => f.hit)) {
      const length = Math.min(C.COLS, game.keyword.length + 1);
      game.keyword = pickKeyword(game.rules, game.keywordRng, length, game.keyword);
      const before = copy(game.board);
      // The heavier half tips downward.
      const spin = heavierSide(game.board) || (game.turnRng() < 0.5 ? 1 : -1);
      turnBoard(game.board, spin);
      game.lastTurn = { before, turned: copy(game.board), spin };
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
  while (game.fallMs >= C.GRAVITY_MS && moveDown(game)) game.fallMs -= C.GRAVITY_MS;
}
