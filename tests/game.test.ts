import { describe, expect, it } from 'vitest';
import { COLS, LOCK_DELAY_MS, MAX_LOCK_RESETS, ROWS, SPAWN_X } from '../src/core/config';
import { apply, createGame, tick, type Game } from '../src/core/game';
import { ALPHABET } from '../src/core/letters';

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
    apply(game, 'rotateCcw');
    expect(game.piece.cell.rotation).toBe(3);
    apply(game, 'hardDrop');
    expect(game.board[at(SPAWN_X, ROWS - 1)]?.rotation).toBe(3);
  });

  it('clears a full row and drops the squares above', () => {
    const game = createGame(1);
    for (let x = 0; x < COLS; x++) if (x !== SPAWN_X) fill(game, x, ROWS - 1);
    fill(game, 0, ROWS - 2, 'Q');
    apply(game, 'hardDrop');
    expect(game.lines).toBe(1);
    expect(game.board[at(0, ROWS - 1)]?.letter).toBe('Q');
    expect(game.board.filter(Boolean)).toHaveLength(1);
  });

  it('keeps a full row that holds a square which is not a letter', () => {
    const game = createGame(1);
    for (let x = 0; x < COLS; x++) if (x !== SPAWN_X) fill(game, x, ROWS - 1, 'E');
    game.board[at(0, ROWS - 1)] = { letter: 'E', rotation: 1 };
    apply(game, 'hardDrop');
    expect(game.lines).toBe(0);
  });

  it('clears a row of turned squares that all read as letters', () => {
    const game = createGame(1);
    for (let x = 0; x < COLS; x++) if (x !== SPAWN_X) fill(game, x, ROWS - 1, 'E');
    game.board[at(0, ROWS - 1)] = { letter: 'S', rotation: 2 };
    game.board[at(1, ROWS - 1)] = { letter: 'N', rotation: 1 };
    apply(game, 'hardDrop');
    expect(game.lines).toBe(1);
  });

  it('counts a number toward a full row', () => {
    const game = createGame(1);
    for (let x = 0; x < COLS; x++) if (x !== SPAWN_X) fill(game, x, ROWS - 1, 'E');
    game.board[at(0, ROWS - 1)] = { letter: 'E', rotation: 2 };
    apply(game, 'hardDrop');
    expect(game.lines).toBe(1);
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

  it('ends when the entry square is taken', () => {
    const game = createGame(1);
    for (let i = 0; i < ROWS; i++) apply(game, 'hardDrop');
    expect(game.over).toBe(true);
  });
});
