import { describe, expect, it } from 'vitest';
import { COLS, GRAVITY_MS, LOCK_DELAY_MS, MAX_LOCK_RESETS } from '../src/core/config';
import { apply, tick, type Game } from '../src/core/game';
import { ALPHABET } from '../src/core/letters';
import { bottom, cell, newGame, occupied, put, squareAt } from './helpers';

// The time from entering an empty column to locking at its foot.
const FALL_AND_LOCK_MS = bottom * GRAVITY_MS + LOCK_DELAY_MS;

const opening = (seed: number) => {
  const game = newGame({ seed });
  return Array.from({ length: 30 }, () => {
    const entry = `${game.piece.cell.letter}${game.piece.x}`;
    apply(game, 'hardDrop');
    return entry;
  });
};

describe('game', () => {
  it('replays the same letters and columns for the same seed', () => {
    expect(opening(7)).toEqual(opening(7));
    expect(opening(7)).not.toEqual(opening(8));
    for (const entry of opening(7)) expect(ALPHABET).toContain(entry[0]);
  });

  it('enters only at columns with room, chosen at random', () => {
    const game = newGame();
    const seen = new Set<number>();
    for (let i = 0; i < 40; i++) {
      game.board.fill(null);
      for (let x = 0; x < COLS; x++) if (x !== 3 && x !== 7) put(game, x, 0, 'B');
      game.piece = { cell: cell('T'), x: 3, y: 1 };
      apply(game, 'hardDrop');
      seen.add(game.piece.x);
    }
    expect([...seen].sort()).toEqual([3, 7]);
  });

  it.each([
    ['left', 0],
    ['right', COLS - 1],
  ] as const)('stops at the %s wall', (action, edge) => {
    const game = newGame();
    for (let i = 0; i < COLS; i++) apply(game, action);
    expect(game.piece.x).toBe(edge);
  });

  it('stops at stacked squares', () => {
    const game = newGame();
    game.piece.x = 0;
    put(game, 1, 0, 'B');
    apply(game, 'right');
    expect(game.piece.x).toBe(0);
  });

  it('turns both ways and keeps the turn after landing', () => {
    const game = newGame();
    game.piece = { cell: cell('T'), x: 0, y: 0 };
    apply(game, 'rotateCw');
    expect(game.piece.cell.rotation).toBe(1);
    apply(game, 'rotateCcw');
    apply(game, 'rotateCcw');
    apply(game, 'hardDrop');
    expect(squareAt(game, 0, bottom)).toEqual(cell('T', 3));
  });

  it('turns a Q into an O for good', () => {
    const game = newGame();
    game.piece.cell = cell('Q');
    apply(game, 'rotateCw');
    apply(game, 'rotateCcw');
    expect(game.piece.cell.letter).toBe('O');
  });

  it('falls one row for each gravity interval', () => {
    const game = newGame();
    tick(game, GRAVITY_MS - 1);
    expect(game.piece.y).toBe(0);
    tick(game, 1);
    expect(game.piece.y).toBe(1);
    tick(game, GRAVITY_MS * 3);
    expect(game.piece.y).toBe(4);
  });

  it('restarts the gravity interval on a soft drop', () => {
    const game = newGame();
    tick(game, GRAVITY_MS - 1);
    apply(game, 'softDrop');
    tick(game, GRAVITY_MS - 1);
    expect(game.piece.y).toBe(1);
    tick(game, 1);
    expect(game.piece.y).toBe(2);
  });

  it.each([1, 16, 100, FALL_AND_LOCK_MS])('locks on time when ticked every %i ms', (step) => {
    const game = newGame();
    let elapsed = 0;
    while (game.pieceId === 1) {
      tick(game, step);
      elapsed += step;
    }
    expect(elapsed).toBe(Math.ceil(FALL_AND_LOCK_MS / step) * step);
  });

  it('starts the next square afresh after an overlong tick', () => {
    const game = newGame();
    tick(game, FALL_AND_LOCK_MS * 3);
    expect(game.pieceId).toBe(2);
    expect([game.piece.y, game.fallMs, game.lockMs]).toEqual([0, 0, 0]);
  });

  it('gives a fresh lock delay on a new row, even with the resets used up', () => {
    const game = newGame();
    put(game, 5, bottom, 'B');
    game.piece = { cell: cell('T'), x: 5, y: bottom - 1 };
    tick(game, LOCK_DELAY_MS - 1);
    game.lockResets = MAX_LOCK_RESETS;
    apply(game, 'left');
    apply(game, 'softDrop');
    tick(game, LOCK_DELAY_MS - 1);
    expect(game.pieceId).toBe(1);
  });

  it('allows a limited number of delay restarts by turning', () => {
    const game = newGame();
    game.piece.y = bottom;
    let turns = 0;
    while (game.pieceId === 1 && turns < 100) {
      tick(game, LOCK_DELAY_MS - 1);
      apply(game, 'rotateCw');
      turns++;
    }
    expect(turns).toBe(MAX_LOCK_RESETS + 2);
  });

  it('ends when the top row is full, then ignores keys and time', () => {
    const game = newGame();
    for (let i = 0; i < COLS * (bottom + 1); i++) apply(game, 'hardDrop');
    expect(game.over).toBe(true);
    const frozen = (g: Game) => [occupied(g), g.pieceId, g.piece.x, g.piece.y];
    const before = frozen(game);
    apply(game, 'right');
    apply(game, 'hardDrop');
    tick(game, FALL_AND_LOCK_MS);
    expect(frozen(game)).toEqual(before);
  });
});
