import { describe, expect, it } from 'vitest';
import { COLS, ROWS } from '../src/core/config';
import { apply, type Game } from '../src/core/game';
import { createRng } from '../src/core/rng';
import { columnHeights, createMouse, HOP_MS, type MousePose } from '../src/render/mouse';
import { bottom, newGame, occupied, put } from './helpers';

const FRAME_MS = 16;

// A mouse that starts in the given column, on a board with the falling square elsewhere.
const scene = (column: number) => {
  const game = newGame();
  game.piece.x = 9;
  // The first draw picks the starting column; the rest set rests and destinations.
  const rest = createRng(2);
  let started = false;
  const mouse = createMouse(() => {
    if (started) return rest();
    started = true;
    return (column + 0.5) / COLS;
  });
  mouse.advance(0, game);
  return { game, mouse };
};

const stack = (game: Game, x: number, height: number) => {
  for (let i = 0; i < height; i++) put(game, x, bottom - i, 'K');
};

// Every pose over a stretch of time.
const watch = (mouse: ReturnType<typeof createMouse>, game: Game, ms: number) =>
  Array.from({ length: Math.ceil(ms / FRAME_MS) }, () => {
    mouse.advance(FRAME_MS, game);
    return mouse.pose()!;
  });

const buried = (game: Game, { x, height, hopping }: MousePose) =>
  !hopping && height < columnHeights(game.board)[Math.round(x)]!;

describe('mouse', () => {
  it('runs well clear of the column a square is falling down', () => {
    const { game, mouse } = scene(2);
    game.piece.x = 2;
    const end = watch(mouse, game, 500).at(-1)!;
    expect(Math.abs(end.x - 2)).toBeGreaterThanOrEqual(2);
  });

  it('leaps out from under a square that lands on it', () => {
    const { game, mouse } = scene(2);
    stack(game, 2, 1);
    const poses = watch(mouse, game, HOP_MS + 50);
    expect(poses[0]!.hopping).toBe(true);
    expect(Math.round(poses.at(-1)!.x)).not.toBe(2);
    expect(buried(game, poses.at(-1)!)).toBe(false);
  });

  it('climbs over a stack without cutting through it', () => {
    const { game, mouse } = scene(2);
    stack(game, 1, ROWS);
    stack(game, 3, 3);
    game.piece.x = 2;
    const poses = watch(mouse, game, 1000);
    expect(poses.filter((p) => buried(game, p))).toEqual([]);
    expect(Math.max(...poses.map((p) => p.height))).toBe(3);
    expect(poses.at(-1)!.x).toBeGreaterThanOrEqual(4);
  });

  it('never crosses a full column while wandering', () => {
    const { game, mouse } = scene(2);
    stack(game, 4, ROWS);
    const xs = watch(mouse, game, 60_000).map((p) => p.x);
    expect(Math.max(...xs)).toBeLessThanOrEqual(3);
    // It does wander: every column on its side gets a visit.
    expect(new Set(xs.filter(Number.isInteger))).toEqual(new Set([0, 1, 2, 3]));
  });

  it('jumps a wall when walled in under the falling square', () => {
    const { game, mouse } = scene(2);
    stack(game, 1, ROWS);
    stack(game, 3, ROWS);
    game.piece.x = 2;
    const end = watch(mouse, game, 1000).at(-1)!;
    expect(Math.round(end.x)).not.toBe(2);
    expect(buried(game, end)).toBe(false);
  });

  it('keeps its feet to the wall when it turns back half way up', () => {
    const { game, mouse } = scene(2);
    stack(game, 1, ROWS);
    stack(game, 3, 6);
    game.piece.x = 2;
    expect(watch(mouse, game, 150).at(-1)).toMatchObject({ x: 2, climbing: 1, facing: 1 });
    stack(game, 3, ROWS);
    game.piece.x = 9;
    // Feet are behind it on the way down, so it faces away from the wall.
    expect(watch(mouse, game, 32).at(-1)).toMatchObject({ x: 2, climbing: -1, facing: -1 });
  });

  it('stands on the new ground after a board turn, without leaping', () => {
    const { game, mouse } = scene(2);
    stack(game, 2, 3);
    game.lastTurn = { before: [], turned: game.board, spin: 1 };
    mouse.advance(FRAME_MS, game);
    expect(mouse.pose()).toMatchObject({ x: 2, height: 3, hopping: false });
  });

  it('is gone once the board is full', () => {
    const { game, mouse } = scene(2);
    for (let x = 0; x < COLS; x++) stack(game, x, ROWS);
    mouse.advance(FRAME_MS, game);
    expect(mouse.pose()).toBeNull();
  });

  it('keeps out of squares and out from under them all through a busy game', () => {
    const game = newGame({ seed: 11 });
    const mouse = createMouse(createRng(4));
    const player = createRng(8);
    const faults: string[] = [];
    let last = { x: -1, height: -1 };
    for (let i = 0; i < 600; i++) {
      if (game.over || occupied(game) > 75) game.board.fill(null);
      game.over = false;
      for (let n = Math.floor(player() * 6); n > 0; n--) {
        apply(game, player() < 0.5 ? 'left' : 'right');
      }
      if (player() < 0.7) apply(game, 'hardDrop');
      const before = JSON.stringify(game);
      const poses = watch(mouse, game, 400);
      expect(JSON.stringify(game)).toBe(before);
      for (const pose of poses) {
        const { x, height, hopping } = pose;
        if (buried(game, pose)) faults.push(`inside a square at ${x},${height}`);
        // Going up, the wall it is gripping is the column it faces.
        const wall = columnHeights(game.board)[x + pose.facing] ?? 0;
        if (pose.climbing === 1 && Number.isInteger(x) && wall < height) {
          faults.push(`back to the wall at ${x},${height}`);
        }
        const still = !hopping && x === last.x && height === last.height;
        if (still && x === game.piece.x) faults.push(`idle under the square at ${x}`);
        if (x < 0 || x > COLS - 1 || height < 0) faults.push(`off the board at ${x},${height}`);
        last = { x, height };
      }
    }
    expect(faults).toEqual([]);
  });
});
