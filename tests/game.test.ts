import { describe, expect, it } from 'vitest';
import { COLS, LOCK_DELAY_MS, MAX_LOCK_RESETS, MIN_GRAVITY_MS, ROWS } from '../src/core/config';
import { apply, createGame as create, gravityMs, tick, type Game } from '../src/core/game';
import { ALPHABET, dealLetter } from '../src/core/letters';

const createGame = (seed: number) =>
  create(seed, { letters: dealLetter, words: new Set<string>(), keywords: [] });
const at = (x: number, y: number) => y * COLS + x;
const fill = (game: Game, x: number, y: number, letter = 'A') => {
  game.board[at(x, y)] = { letter, rotation: 0 };
};

describe('game', () => {
  it('deals the same letters for the same seed', () => {
    const a = createGame(7);
    const b = createGame(7);
    for (let i = 0; i < 30; i++) {
      expect(a.piece.cell.letter).toBe(b.piece.cell.letter);
      expect(ALPHABET).toContain(a.piece.cell.letter);
      apply(a, 'hardDrop');
      apply(b, 'hardDrop');
    }
  });

  it('stops at walls and at stacked squares', () => {
    const game = createGame(1);
    for (let i = 0; i < 20; i++) apply(game, 'left');
    expect(game.piece.x).toBe(0);
    fill(game, 1, 0);
    apply(game, 'right');
    expect(game.piece.x).toBe(0);
  });

  it('turns both ways and keeps the turn after landing', () => {
    const game = createGame(1);
    const { x } = game.piece;
    game.piece.cell.letter = 'T';
    apply(game, 'rotateCcw');
    expect(game.piece.cell.rotation).toBe(3);
    apply(game, 'hardDrop');
    expect(game.board[at(x, ROWS - 1)]?.rotation).toBe(3);
  });

  it('locks after the delay', () => {
    const game = createGame(1);
    game.piece.y = ROWS - 1;
    tick(game, LOCK_DELAY_MS - 1);
    expect(game.pieceId).toBe(1);
    tick(game, 1);
    expect(game.pieceId).toBe(2);
  });

  it('cannot be stalled forever by turning', () => {
    const game = createGame(1);
    game.piece.y = ROWS - 1;
    let turns = 0;
    while (game.pieceId === 1 && turns < 100) {
      tick(game, LOCK_DELAY_MS - 1);
      apply(game, 'rotateCw');
      turns++;
    }
    expect(turns).toBeLessThanOrEqual(MAX_LOCK_RESETS + 2);
  });

  it('falls 10% faster for each word spelled', () => {
    const game = createGame(1);
    expect(gravityMs(game)).toBe(500);
    game.wordCount = 2;
    expect(gravityMs(game)).toBeCloseTo(500 / 1.1 ** 2);
    game.wordCount = 1000;
    expect(gravityMs(game)).toBe(MIN_GRAVITY_MS);
  });

  it('enters at random columns', () => {
    const game = createGame(1);
    const seen = new Set<number>();
    for (let i = 0; i < 40; i++) {
      seen.add(game.piece.x);
      apply(game, 'hardDrop');
    }
    expect(seen.size).toBeGreaterThan(5);
  });

  it('turns a Q into an O for good', () => {
    const game = createGame(1);
    game.piece.cell.letter = 'Q';
    apply(game, 'rotateCw');
    apply(game, 'rotateCcw');
    expect(game.piece.cell.letter).toBe('O');
  });

  it('ends when the top row is full', () => {
    const game = createGame(1);
    for (let i = 0; i < COLS * ROWS; i++) apply(game, 'hardDrop');
    expect(game.over).toBe(true);
    expect(game.board.slice(0, COLS).every(Boolean)).toBe(true);
  });
});
